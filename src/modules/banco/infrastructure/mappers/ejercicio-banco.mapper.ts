import { EjercicioBanco } from '../../domain/ejercicio-banco';
import { EjercicioBanco as EjercicioBancoEntity } from '../entities/ejercicio-banco.entity';

export class EjercicioBancoMapper {
  static aDominio(entidad: EjercicioBancoEntity): EjercicioBanco {
    return new EjercicioBanco(
      entidad.id,
      entidad.nombre,
      entidad.grupoMuscular,
    );
  }
}
