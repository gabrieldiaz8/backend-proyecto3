import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { RegistroYaCreadoError } from '../../domain/errors/registro-ya-creado.error';
import type { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import {
  ConflictoVersionRegistroEntrenamiento,
  RegistroEntrenamientoGuardado,
  RegistroEntrenamientoRepository,
} from '../../domain/registro-entrenamiento.repository';
import { RegistroEjercicioEntity } from '../entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from '../entities/serie-realizada.entity';
import { RegistroEntrenamientoMapper } from '../mappers/registro-entrenamiento.mapper';

const RELACIONES = { ejercicios: { series: true } };
// Nombre de la restricción UNIQUE de (alumno_id, dia_id, fecha) en PostgreSQL.
const UQ_REGISTRO_ALUMNO_DIA_FECHA = 'UQ_4e32fa462d1c1d3eb464a710796';

function esConflictoDeAlta(error: unknown): error is QueryFailedError {
  if (!(error instanceof QueryFailedError)) return false;

  const driverError: unknown = error.driverError;
  return (
    typeof driverError === 'object' &&
    driverError !== null &&
    'code' in driverError &&
    driverError.code === '23505' &&
    'constraint' in driverError &&
    driverError.constraint === UQ_REGISTRO_ALUMNO_DIA_FECHA
  );
}

@Injectable()
export class TypeOrmRegistroEntrenamientoRepository extends RegistroEntrenamientoRepository {
  constructor(
    @InjectRepository(RegistroEntrenamientoEntity)
    private readonly repositorio: Repository<RegistroEntrenamientoEntity>,
  ) {
    super();
  }

  async buscarPorAlumnoDiaYFecha(
    alumnoId: number,
    diaId: number,
    fecha: string,
  ): Promise<RegistroEntrenamientoGuardado | null> {
    const entidad = await this.repositorio.findOne({
      where: { alumnoId, diaId, fecha },
      relations: RELACIONES,
    });
    return entidad === null ? null : this.aGuardado(entidad);
  }

  async guardar(
    registro: RegistroEntrenamiento,
    versionEsperada?: number,
  ): Promise<RegistroEntrenamientoGuardado> {
    const entidad = RegistroEntrenamientoMapper.aPersistencia(registro);

    return this.repositorio.manager.transaction(async (manager) => {
      let id: number;
      if (registro.id === null) {
        try {
          id = await this.insertarRegistro(manager, entidad);
        } catch (error) {
          if (esConflictoDeAlta(error)) {
            throw new RegistroYaCreadoError(error);
          }
          throw error;
        }
      } else {
        id = registro.id;
        if (
          versionEsperada === undefined ||
          !Number.isInteger(versionEsperada) ||
          versionEsperada < 1 ||
          versionEsperada > 2147483647
        ) {
          throw new Error(
            'La corrección requiere una versión esperada válida.',
          );
        }
        await this.corregirRegistro(manager, entidad, versionEsperada);
      }

      const persistido = await manager.findOneOrFail(
        RegistroEntrenamientoEntity,
        {
          where: { id },
          relations: RELACIONES,
        },
      );
      return this.aGuardado(persistido);
    });
  }

  private async insertarRegistro(
    manager: EntityManager,
    entidad: RegistroEntrenamientoEntity,
  ): Promise<number> {
    const { identifiers } = await manager.insert(RegistroEntrenamientoEntity, {
      alumnoId: entidad.alumnoId,
      diaId: entidad.diaId,
      fecha: entidad.fecha,
      observacionGeneral: entidad.observacionGeneral,
      version: 1,
    });
    const id = identifiers[0].id as number;
    for (const ejercicio of entidad.ejercicios) {
      await this.insertarEjercicio(manager, id, ejercicio);
    }
    return id;
  }

  private async corregirRegistro(
    manager: EntityManager,
    entidad: RegistroEntrenamientoEntity,
    versionEsperada: number,
  ): Promise<void> {
    const { id, alumnoId, diaId, fecha } = entidad;
    const { affected } = await manager.update(
      RegistroEntrenamientoEntity,
      { id, version: versionEsperada, alumnoId, diaId, fecha },
      {
        observacionGeneral: entidad.observacionGeneral,
        version: () => '"version" + 1',
      },
    );
    if (affected !== 1) {
      throw new ConflictoVersionRegistroEntrenamiento(id, versionEsperada);
    }

    const ejercicios = await manager.find(RegistroEjercicioEntity, {
      where: { registro: { id } },
      relations: { series: true },
    });
    const existentes = new Map(
      ejercicios.map((ejercicio) => [ejercicio.ejercicioRutinaId, ejercicio]),
    );

    for (const ejercicio of entidad.ejercicios) {
      const existente = existentes.get(ejercicio.ejercicioRutinaId);
      if (existente === undefined) {
        await this.insertarEjercicio(manager, id, ejercicio);
        continue;
      }
      if (existente.observacion !== ejercicio.observacion) {
        await manager.update(RegistroEjercicioEntity, existente.id, {
          observacion: ejercicio.observacion,
        });
      }
      await this.reconciliarSeries(
        manager,
        existente.id,
        ejercicio.series,
        existente.series,
      );
    }
  }

  private async insertarEjercicio(
    manager: EntityManager,
    registroId: number,
    ejercicio: RegistroEjercicioEntity,
  ): Promise<void> {
    const { identifiers } = await manager.insert(RegistroEjercicioEntity, {
      registro: { id: registroId },
      ejercicioRutinaId: ejercicio.ejercicioRutinaId,
      ejercicioBancoId: ejercicio.ejercicioBancoId,
      observacion: ejercicio.observacion,
      plan: ejercicio.plan,
    });
    await this.reconciliarSeries(
      manager,
      identifiers[0].id as number,
      ejercicio.series,
      [],
    );
  }

  private async reconciliarSeries(
    manager: EntityManager,
    ejercicioId: number,
    series: SerieRealizadaEntity[],
    persistidas: SerieRealizadaEntity[],
  ): Promise<void> {
    const existentes = new Map(
      persistidas.map((serie) => [serie.numero, serie]),
    );
    for (const { numero, peso, repeticiones } of series) {
      const existente = existentes.get(numero);
      if (existente === undefined) {
        await manager.insert(SerieRealizadaEntity, {
          ejercicio: { id: ejercicioId },
          numero,
          peso,
          repeticiones,
        });
      } else if (
        existente.peso !== peso ||
        existente.repeticiones !== repeticiones
      ) {
        await manager.update(SerieRealizadaEntity, existente.id, {
          peso,
          repeticiones,
        });
      }
      existentes.delete(numero);
    }
    if (existentes.size > 0) {
      await manager.delete(
        SerieRealizadaEntity,
        [...existentes.values()].map(({ id }) => id),
      );
    }
  }

  private aGuardado(
    entidad: RegistroEntrenamientoEntity,
  ): RegistroEntrenamientoGuardado {
    return {
      registro: RegistroEntrenamientoMapper.aDominio(
        entidad,
      ) as RegistroEntrenamientoGuardado['registro'],
      version: entidad.version,
    };
  }
}
