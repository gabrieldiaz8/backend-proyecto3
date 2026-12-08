import { CriteriosEjercicioBanco } from '../../domain/ejercicio-banco.repository';

export class BuscarEjerciciosQuery implements CriteriosEjercicioBanco {
  constructor(
    public readonly nombre?: string,
    public readonly grupoMuscular?: string,
  ) {}
}
