import type { EjercicioBancoResumen } from '../domain/ejercicio-banco.port';
import type { RutinaGuardada } from '../domain/rutina.repository';
import type { MiRutinaDto } from './dto/mi-rutina.dto';

export class MiRutinaMapper {
  static aDto(
    rutina: RutinaGuardada,
    hoy: string,
    banco: readonly EjercicioBancoResumen[],
  ): MiRutinaDto {
    const { fechaInicio } = rutina;
    const fechaFin = rutina.fechaFin();
    const semanaActual = rutina.semanaDe(hoy);
    if (fechaInicio === null || fechaFin === null || semanaActual === null) {
      throw new Error('La rutina vigente no tiene un período válido.');
    }

    const bancoPorId = new Map(
      banco.map((ejercicio) => [ejercicio.id, ejercicio]),
    );

    return {
      rutina: {
        id: rutina.id,
        nombre: rutina.nombre.valor,
        descripcion: rutina.descripcion?.valor ?? null,
        fechaInicio,
        fechaFin,
        duracionSemanas: rutina.duracionSemanas.valor,
        semanaActual,
        rir: rutina.rirDeSemana(semanaActual),
        dias: rutina.dias.map((dia) => ({
          id: MiRutinaMapper.idGuardado(dia.id),
          nombre: dia.nombre.valor,
          orden: dia.orden,
          ejercicios: dia.ejercicios.map((ejercicio) => {
            const resumen = bancoPorId.get(ejercicio.ejercicioBancoId);
            if (!resumen) {
              throw new Error(
                `Falta en el banco el ejercicio ${ejercicio.ejercicioBancoId}.`,
              );
            }

            const { id, nombre, grupoMuscular } = resumen;
            return {
              ejercicioRutinaId: MiRutinaMapper.idGuardado(ejercicio.id),
              ejercicio: { id, nombre, grupoMuscular },
              orden: ejercicio.orden,
              descansoSegundos: ejercicio.descansoSegundos?.valor ?? null,
              indicaciones: ejercicio.indicaciones?.valor ?? null,
              series: ejercicio.seriesDeSemana(semanaActual),
            };
          }),
        })),
      },
    };
  }

  private static idGuardado(id: number | null): number {
    if (id === null) {
      throw new Error('La rutina tiene elementos sin guardar.');
    }
    return id;
  }
}
