import { Injectable } from '@nestjs/common';
import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import { RutinaRepository } from '../../../planificacion/domain/rutina.repository';
import { PlanificacionRegistroPort } from '../../application/ports/planificacion-registro.port';
import type { PlanificacionParaRegistro } from '../../application/ports/planificacion-registro.port';

@Injectable()
export class PlanificacionRegistroAdapter implements PlanificacionRegistroPort {
  constructor(
    private readonly rutinas: RutinaRepository,
    private readonly banco: EjercicioBancoQueryService,
  ) {}

  async consultarDia(
    alumnoId: number,
    diaId: number,
    fecha: string,
    hoy: string,
  ): Promise<PlanificacionParaRegistro> {
    const publicadas = await this.rutinas.buscarPublicadasPorAlumno(alumnoId);
    const rutina = publicadas.find(
      (publicada) => publicada.situacion(hoy) === 'VIGENTE',
    );
    const dia = rutina?.todosLosDias.find(({ id }) => id === diaId);
    if (!rutina || !dia) {
      return { estado: 'DIA_AJENO_A_RUTINA_VIGENTE' };
    }
    if (dia.eliminado) {
      return { estado: 'DIA_ELIMINADO' };
    }

    const semana = rutina.semanaDe(fecha);
    if (semana === null || semana < 1 || fecha > hoy) {
      return { estado: 'FECHA_FUERA_DE_PERIODO' };
    }

    const rir = rutina.rirDeSemana(semana);
    const activos = dia.ejercicios;
    const ids = [
      ...new Set(activos.map(({ ejercicioBancoId }) => ejercicioBancoId)),
    ];
    const ejerciciosBanco = ids.length
      ? await this.banco.obtenerPorIds(ids)
      : [];
    const porId = new Map(
      ejerciciosBanco.map((ejercicio) => [ejercicio.id, ejercicio]),
    );

    return {
      estado: 'DISPONIBLE',
      nombreDia: dia.nombre.valor,
      ejercicios: activos.map((activo) => {
        const ejercicio = porId.get(activo.ejercicioBancoId);
        if (!ejercicio) {
          throw new Error(
            `Falta en el banco el ejercicio ${activo.ejercicioBancoId}.`,
          );
        }
        if (activo.id === null) {
          throw new Error('La rutina tiene elementos sin guardar.');
        }

        return {
          ejercicioRutinaId: activo.id,
          ejercicio: { id: ejercicio.id, nombre: ejercicio.nombre },
          plan: { semana, rir, series: activo.seriesDeSemana(semana) },
        };
      }),
    };
  }
}
