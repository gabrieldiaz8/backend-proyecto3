import { Cuenta } from '../../domain/cuenta';
import { Alumno as AlumnoEntity } from '../entities/alumno.entity';
import { Cuenta as CuentaEntity } from '../entities/cuenta.entity';
import { Entrenador as EntrenadorEntity } from '../entities/entrenador.entity';

export class CuentaMapper {
  static aDominio(entidad: CuentaEntity): Cuenta {
    return new Cuenta(
      entidad.id,
      entidad.correo,
      entidad.contrasenaHash,
      entidad.rol,
      entidad.entrenador?.id ?? null,
      entidad.alumno?.id ?? null,
    );
  }

  static aEntidad(cuenta: Cuenta): CuentaEntity {
    const entidad = new CuentaEntity();

    if (cuenta.id !== null) {
      entidad.id = cuenta.id;
    }

    entidad.correo = cuenta.correo;
    entidad.contrasenaHash = cuenta.contrasenaHash;
    entidad.rol = cuenta.rol;
    entidad.entrenador =
      cuenta.entrenadorId === null
        ? null
        : ({ id: cuenta.entrenadorId } as EntrenadorEntity);
    entidad.alumno =
      cuenta.alumnoId === null
        ? null
        : ({ id: cuenta.alumnoId } as AlumnoEntity);

    return entidad;
  }
}
