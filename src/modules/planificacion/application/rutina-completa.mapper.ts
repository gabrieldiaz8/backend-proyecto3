import { EjercicioBancoResumen } from '../domain/ejercicio-banco.port';
import { EjercicioRutina } from '../domain/ejercicio-rutina';
import { RutinaGuardada } from '../domain/rutina.repository';
import {
  RutinaCompletaDto,
  SemanaEjercicioDto,
  SemanaRutinaDto,
} from './dto/rutina-completa.dto';

// Arma la respuesta del GET de la rutina completa. Solo días y ejercicios
// activos, en orden, y solo las semanas con configuración: con RIR en la rutina
// y con series en cada ejercicio (US-07).
export class RutinaCompletaMapper {
  static aDto(
    rutina: RutinaGuardada,
    hoy: string,
    banco: readonly EjercicioBancoResumen[],
  ): RutinaCompletaDto {
    const bancoPorId = new Map(banco.map((e) => [e.id, e]));

    return {
      id: rutina.id,
      alumno_id: rutina.alumnoId,
      nombre: rutina.nombre.valor,
      descripcion: rutina.descripcion?.valor ?? null,
      situacion: rutina.situacion(hoy),
      duracion_semanas: rutina.duracionSemanas.valor,
      fecha_inicio: rutina.fechaInicio,
      fecha_fin: rutina.fechaFin(),
      fecha_inicio_fijada: rutina.fechaInicioFijada,
      semanas: RutinaCompletaMapper.semanasConRir(rutina),
      dias: rutina.dias.map((dia) => ({
        id: RutinaCompletaMapper.idGuardado(dia.id),
        nombre: dia.nombre.valor,
        orden: dia.orden,
        ejercicios: dia.ejercicios.map((ejercicio) => {
          const delBanco = bancoPorId.get(ejercicio.ejercicioBancoId);
          // Todo ejercicio planificado referencia uno del banco (RN-10): si
          // falta, los datos son inconsistentes y no es un error del cliente.
          if (!delBanco) {
            throw new Error(
              `Falta en el banco el ejercicio ${ejercicio.ejercicioBancoId}.`,
            );
          }

          return {
            ejercicio_rutina_id: RutinaCompletaMapper.idGuardado(ejercicio.id),
            ejercicio: {
              id: delBanco.id,
              nombre: delBanco.nombre,
              grupo_muscular: delBanco.grupoMuscular,
            },
            orden: ejercicio.orden,
            descanso_segundos: ejercicio.descansoSegundos?.valor ?? null,
            indicaciones: ejercicio.indicaciones?.valor ?? null,
            semanas: RutinaCompletaMapper.semanasConSeries(
              ejercicio,
              rutina.duracionSemanas.valor,
            ),
          };
        }),
      })),
    };
  }

  private static semanasConRir(rutina: RutinaGuardada): SemanaRutinaDto[] {
    return rutina.semanas
      .filter(({ numero }) => numero <= rutina.duracionSemanas.valor)
      .flatMap(({ numero, rir }) =>
        rir === null ? [] : [{ numero, rir: rir.valor }],
      );
  }

  private static semanasConSeries(
    ejercicio: EjercicioRutina,
    duracionSemanas: number,
  ): SemanaEjercicioDto[] {
    const numeros = [...new Set(ejercicio.series.map(({ semana }) => semana))]
      .filter((numero) => numero <= duracionSemanas)
      .sort((a, b) => a - b);

    return numeros.map((numero) => ({
      numero,
      series: ejercicio.seriesDeSemana(numero),
    }));
  }

  private static idGuardado(id: number | null): number {
    if (id === null) {
      throw new Error('La rutina tiene elementos sin guardar.');
    }
    return id;
  }
}
