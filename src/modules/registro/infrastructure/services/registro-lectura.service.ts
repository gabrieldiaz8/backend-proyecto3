import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  PesoRegistradoDto,
  RegistroDetalleDto,
  RegistroResumenDto,
} from '../../application/dto/registro-lectura.dto';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';

@Injectable()
export class RegistroLecturaService {
  constructor(
    @InjectRepository(RegistroEntrenamientoEntity)
    private readonly registros: Repository<RegistroEntrenamientoEntity>,
  ) {}

  async listarPorAlumno(alumnoId: number): Promise<RegistroResumenDto[]> {
    const registros = await this.registros.find({
      select: { id: true, fecha: true, diaId: true },
      where: { alumnoId },
      order: { fecha: 'DESC', id: 'DESC' },
    });
    return registros.map(({ id, fecha, diaId }) => ({ id, fecha, diaId }));
  }

  // Incluye registros de días eliminados lógicamente: el historial se conserva.
  async fechaUltimoRegistro(rutinaId: number): Promise<string | null> {
    const fila = await this.registros
      .createQueryBuilder('registro')
      .innerJoin('dia_entrenamiento', 'dia', '"dia"."id" = "registro"."dia_id"')
      .select('to_char(MAX("registro"."fecha"), \'YYYY-MM-DD\')', 'fecha')
      .where('"dia"."rutina_id" = :rutinaId', { rutinaId })
      .getRawOne<{ fecha: string | null }>();

    return fila?.fecha ?? null;
  }

  async obtenerDetalle(registroId: number): Promise<RegistroDetalleDto | null> {
    const registro = await this.registros
      .createQueryBuilder('registro')
      .leftJoinAndSelect('registro.ejercicios', 'ejercicio')
      .leftJoinAndSelect('ejercicio.series', 'serie')
      .where('registro.id = :registroId', { registroId })
      .orderBy('ejercicio.id', 'ASC')
      .addOrderBy('serie.numero', 'ASC')
      .getOne();
    if (registro === null) {
      return null;
    }
    const { id, alumnoId, diaId, fecha, observacionGeneral, ejercicios } =
      registro;

    return {
      id,
      alumnoId,
      diaId,
      fecha,
      observacionGeneral,
      ejercicios: ejercicios.map(
        ({
          ejercicioRutinaId,
          ejercicioBancoId,
          observacion,
          plan,
          series,
        }) => ({
          ejercicioRutinaId,
          ejercicioBancoId,
          observacion,
          plan: plan && {
            semana: plan.semana,
            rir: plan.rir ?? null,
            series: [...plan.series]
              .sort((a, b) => a.numero - b.numero)
              .map(({ numero, repeticiones }) => ({ numero, repeticiones })),
          },
          series: series.map(({ numero, peso, repeticiones }) => ({
            numero,
            peso,
            repeticiones,
          })),
        }),
      ),
    };
  }

  async listarEjercicioIdsConPeso(alumnoId: number): Promise<number[]> {
    const filas = await this.consultarSeriesConPeso(alumnoId)
      .select('ejercicio.ejercicioBancoId', 'ejercicioBancoId')
      .distinct()
      .getRawMany<{ ejercicioBancoId: number | string }>();
    return filas.map(({ ejercicioBancoId }) => Number(ejercicioBancoId));
  }

  async listarPesosPorEjercicio(
    alumnoId: number,
    ejercicioBancoId: number,
  ): Promise<PesoRegistradoDto[]> {
    const filas = await this.consultarSeriesConPeso(alumnoId)
      .select("to_char(registro.fecha, 'YYYY-MM-DD')", 'fecha')
      .addSelect('serie.peso', 'peso')
      .andWhere('ejercicio.ejercicioBancoId = :ejercicioBancoId', {
        ejercicioBancoId,
      })
      .orderBy('registro.fecha', 'ASC')
      .getRawMany<{ fecha: string; peso: number | string }>();
    return filas.map(({ fecha, peso }) => ({ fecha, peso: Number(peso) }));
  }

  private consultarSeriesConPeso(alumnoId: number) {
    return this.registros
      .createQueryBuilder('registro')
      .innerJoin('registro.ejercicios', 'ejercicio')
      .innerJoin('ejercicio.series', 'serie')
      .where('registro.alumnoId = :alumnoId', { alumnoId })
      .andWhere('serie.peso IS NOT NULL');
  }
}
