import { EjercicioBanco } from './ejercicio-banco';

export interface CriteriosEjercicioBanco {
  nombre?: string;
  grupoMuscular?: string;
}

export abstract class EjercicioBancoRepository {
  abstract buscar(
    criterios: CriteriosEjercicioBanco,
  ): Promise<EjercicioBanco[]>;
  abstract listarGruposMusculares(): Promise<string[]>;
  // No garantiza orden de los resultados.
  abstract obtenerPorIds(ids: number[]): Promise<EjercicioBanco[]>;
}
