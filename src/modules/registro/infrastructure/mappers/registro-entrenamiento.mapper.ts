import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import { SerieRealizada } from '../../domain/serie-realizada';
import { RegistroEjercicioEntity } from '../entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from '../entities/serie-realizada.entity';

export class RegistroEntrenamientoMapper {
  static aDominio(entidad: RegistroEntrenamientoEntity): RegistroEntrenamiento {
    if (!Array.isArray(entidad.ejercicios)) {
      throw new Error(
        'La relación ejercicios del registro debe estar cargada.',
      );
    }

    return RegistroEntrenamiento.reconstituir({
      id: entidad.id,
      alumnoId: entidad.alumnoId,
      diaId: entidad.diaId,
      fecha: entidad.fecha,
      observacionGeneral: entidad.observacionGeneral,
      ejercicios: [...entidad.ejercicios]
        .sort((a, b) => a.id - b.id)
        .map((ejercicio) =>
          RegistroEntrenamientoMapper.ejercicioADominio(ejercicio),
        ),
    });
  }

  static aPersistencia(
    registro: RegistroEntrenamiento,
  ): RegistroEntrenamientoEntity {
    const entidad = new RegistroEntrenamientoEntity();
    if (registro.id !== null) {
      entidad.id = registro.id;
    }
    entidad.alumnoId = registro.alumnoId;
    entidad.diaId = registro.diaId;
    entidad.fecha = registro.fecha.valor;
    entidad.observacionGeneral = registro.observacionGeneral;
    entidad.ejercicios = registro.ejercicios.map((ejercicio) =>
      RegistroEntrenamientoMapper.ejercicioAPersistencia(ejercicio, entidad),
    );
    return entidad;
  }

  private static ejercicioADominio(ejercicio: RegistroEjercicioEntity) {
    if (!Array.isArray(ejercicio.series)) {
      throw new Error(
        `La relación series del ejercicio registrado ${ejercicio.id} debe estar cargada.`,
      );
    }

    // Al reconstituir, el dominio copia el plan y ordena las series por número.
    return {
      ejercicioRutinaId: ejercicio.ejercicioRutinaId,
      ejercicioBancoId: ejercicio.ejercicioBancoId,
      observacion: ejercicio.observacion,
      plan: ejercicio.plan,
      series: ejercicio.series.map((serie) => SerieRealizada.crear(serie)),
    };
  }

  private static ejercicioAPersistencia(
    ejercicio: RegistroEntrenamiento['ejercicios'][number],
    registro: RegistroEntrenamientoEntity,
  ): RegistroEjercicioEntity {
    const entidad = new RegistroEjercicioEntity();
    entidad.registro = registro;
    entidad.ejercicioRutinaId = ejercicio.ejercicioRutinaId;
    entidad.ejercicioBancoId = ejercicio.ejercicioBancoId;
    entidad.observacion = ejercicio.observacion;
    const { plan } = ejercicio;
    entidad.plan =
      plan === null
        ? null
        : { ...plan, series: plan.series.map((serie) => ({ ...serie })) };
    entidad.series = ejercicio.series.map((serie) => {
      const realizada = new SerieRealizadaEntity();
      realizada.ejercicio = entidad;
      realizada.numero = serie.numero;
      realizada.peso = serie.peso?.valor ?? null;
      realizada.repeticiones = serie.repeticiones?.valor ?? null;
      return realizada;
    });
    return entidad;
  }
}
