import { Rutina } from '../../domain/rutina';
import { RutinaGuardada } from '../../domain/rutina.repository';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';

export class RutinaMapper {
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

    return entidad;
  }
}
