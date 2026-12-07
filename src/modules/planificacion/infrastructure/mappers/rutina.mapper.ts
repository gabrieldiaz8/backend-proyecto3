import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import { Rutina } from '../../domain/rutina';
import { RutinaGuardada } from '../../domain/rutina.repository';
import { DiaEntrenamiento as DiaEntrenamientoEntity } from '../entities/dia-entrenamiento.entity';
import { EjercicioRutina as EjercicioRutinaEntity } from '../entities/ejercicio-rutina.entity';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';

export class RutinaMapper {
  // La entidad debe venir con sus días y ejercicios cargados.
  static aDominio(entidad: RutinaEntity): RutinaGuardada {
    return Rutina.reconstituir({
      id: entidad.id,
      alumnoId: entidad.alumnoId,
      nombre: entidad.nombre,
      descripcion: entidad.descripcion,
      fechaInicio: entidad.fechaInicio,
      fechaInicioFijada: entidad.fechaInicioFijada,
      duracionSemanas: entidad.duracionSemanas,
      estadoPublicacion: entidad.estadoPublicacion,
      dias: entidad.dias.map((dia) => RutinaMapper.diaADominio(dia)),
    }) as RutinaGuardada;
  }

  static aEntidad(rutina: Rutina): RutinaEntity {
    const entidad = new RutinaEntity();

    if (rutina.id !== null) {
      entidad.id = rutina.id;
    }

    entidad.alumnoId = rutina.alumnoId;
    entidad.nombre = rutina.nombre.valor;
    entidad.descripcion = rutina.descripcion?.valor ?? null;
    entidad.fechaInicio = rutina.fechaInicio;
    entidad.fechaInicioFijada = rutina.fechaInicioFijada;
    entidad.duracionSemanas = rutina.duracionSemanas.valor;
    entidad.estadoPublicacion = rutina.estadoPublicacion;
    entidad.dias = rutina.todosLosDias.map((dia) =>
      RutinaMapper.diaAEntidad(dia),
    );

    return entidad;
  }

  private static diaADominio(entidad: DiaEntrenamientoEntity) {
    return DiaEntrenamiento.reconstituir({
      id: entidad.id,
      nombre: entidad.nombre,
      orden: entidad.orden,
      eliminado: entidad.eliminado,
      ejercicios: entidad.ejercicios.map((ejercicio) =>
        EjercicioRutina.reconstituir({
          id: ejercicio.id,
          ejercicioBancoId: ejercicio.ejercicioBancoId,
          orden: ejercicio.orden,
          descansoSegundos: ejercicio.descansoSegundos,
          indicaciones: ejercicio.indicaciones,
          eliminado: ejercicio.eliminado,
        }),
      ),
    });
  }

  private static diaAEntidad(dia: DiaEntrenamiento): DiaEntrenamientoEntity {
    const entidad = new DiaEntrenamientoEntity();

    if (dia.id !== null) {
      entidad.id = dia.id;
    }

    entidad.nombre = dia.nombre.valor;
    entidad.orden = dia.orden;
    entidad.eliminado = dia.eliminado;
    entidad.ejercicios = dia.todosLosEjercicios.map((ejercicio) =>
      RutinaMapper.ejercicioAEntidad(ejercicio),
    );

    return entidad;
  }

  private static ejercicioAEntidad(
    ejercicio: EjercicioRutina,
  ): EjercicioRutinaEntity {
    const entidad = new EjercicioRutinaEntity();

    if (ejercicio.id !== null) {
      entidad.id = ejercicio.id;
    }

    entidad.ejercicioBancoId = ejercicio.ejercicioBancoId;
    entidad.orden = ejercicio.orden;
    entidad.descansoSegundos = ejercicio.descansoSegundos?.valor ?? null;
    entidad.indicaciones = ejercicio.indicaciones?.valor ?? null;
    entidad.eliminado = ejercicio.eliminado;

    return entidad;
  }
}
