import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { FechaUltimoRegistroPort } from '../../domain/fecha-ultimo-registro.port';
import { Rutina } from '../../domain/rutina';
import { RutinaRepository } from '../../domain/rutina.repository';
import { VigenciaService } from '../../domain/vigencia.service';

export interface ModificarRutinaEntrada {
  entrenadorId: number;
  rutinaId: number;
  nombre?: unknown;
  descripcion?: unknown;
  duracionSemanas?: unknown;
  fechaInicio?: string;
}

export interface RutinaFuturaReajustada {
  id: number;
  fechaInicio: string;
  fechaFin: string;
}

@Injectable()
export class ModificarRutinaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly fechaUltimoRegistro: FechaUltimoRegistroPort,
    private readonly vigenciaService: VigenciaService,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: ModificarRutinaEntrada,
  ): Promise<RutinaFuturaReajustada | null> {
    if (!Number.isInteger(entrada.rutinaId)) {
      throw new DomainError('NO_ENCONTRADO', 'La rutina no existe.');
    }

    const rutina = await this.rutinaRepository.buscarPorId(entrada.rutinaId);
    if (rutina === null) {
      throw new DomainError('NO_ENCONTRADO', 'La rutina no existe.');
    }

    const pertenece = await this.alumnoEntrenador.perteneceAlEntrenador(
      rutina.alumnoId,
      entrada.entrenadorId,
    );
    if (!pertenece) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const hoy = this.reloj.hoy();
    rutina.asegurarEditable(hoy);

    const modificaVigencia =
      entrada.duracionSemanas !== undefined ||
      entrada.fechaInicio !== undefined;
    const rutinasPublicadas = modificaVigencia
      ? await this.rutinaRepository.buscarPublicadasPorAlumno(rutina.alumnoId)
      : [];

    let modificada: Rutina = rutina;
    if (entrada.nombre !== undefined || entrada.descripcion !== undefined) {
      modificada = modificada.modificarDatos(
        {
          nombre: entrada.nombre,
          descripcion: entrada.descripcion,
        },
        hoy,
      );
    }

    let futuraRecalculada: Rutina | null = null;
    if (entrada.duracionSemanas !== undefined) {
      const acorta =
        typeof entrada.duracionSemanas === 'number' &&
        entrada.duracionSemanas < rutina.duracionSemanas.valor;
      const ultimaFecha =
        rutina.estadoPublicacion === 'PUBLICADA' && acorta
          ? await this.fechaUltimoRegistro.fechaUltimoRegistro(rutina.id)
          : null;
      modificada = modificada.cambiarDuracion(
        entrada.duracionSemanas,
        ultimaFecha,
        hoy,
      );
      futuraRecalculada = this.vigenciaService.recalcularRutinaFutura(
        modificada,
        rutinasPublicadas,
        hoy,
      );
    }

    if (entrada.fechaInicio !== undefined) {
      modificada = this.vigenciaService.cambiarFechaInicio(
        modificada,
        rutinasPublicadas,
        entrada.fechaInicio,
        hoy,
      );
    }

    if (futuraRecalculada !== null) {
      const guardadas = await this.rutinaRepository.guardarVarias([
        modificada,
        futuraRecalculada,
      ]);
      const futuraGuardada = guardadas[1];
      const fechaFin = futuraGuardada?.fechaFin();

      if (
        futuraGuardada?.id === null ||
        futuraGuardada?.id === undefined ||
        futuraGuardada.fechaInicio === null ||
        fechaFin === null ||
        fechaFin === undefined
      ) {
        throw new Error('No se pudo recuperar la rutina futura reajustada.');
      }

      return {
        id: futuraGuardada.id,
        fechaInicio: futuraGuardada.fechaInicio,
        fechaFin,
      };
    }

    await this.rutinaRepository.guardar(modificada);
    return null;
  }
}
