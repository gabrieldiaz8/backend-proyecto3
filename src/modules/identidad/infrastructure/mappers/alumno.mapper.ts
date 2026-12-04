import { Alumno, AlumnoResumen } from '../../domain/alumno';
import { Alumno as AlumnoEntity } from '../entities/alumno.entity';

export class AlumnoMapper {
  static aDominio(entidad: AlumnoEntity): Alumno {
    return new Alumno(
      entidad.id,
      entidad.nombre,
      entidad.apellido,
      entidad.dni,
      entidad.entrenador.id,
    );
  }

  static aResumen(entidad: AlumnoEntity): AlumnoResumen {
    return {
      id: entidad.id,
      nombre: entidad.nombre,
      apellido: entidad.apellido,
    };
  }
}
