import { BuscarEjerciciosQuery } from './buscar-ejercicios.query';

export interface EntradaBuscarEjercicios {
  nombre?: unknown;
  grupo_muscular?: unknown;
}

export class BuscarEjerciciosQueryFactory {
  static crear(entrada: EntradaBuscarEjercicios): BuscarEjerciciosQuery {
    return new BuscarEjerciciosQuery(
      BuscarEjerciciosQueryFactory.normalizar(entrada.nombre),
      BuscarEjerciciosQueryFactory.normalizar(entrada.grupo_muscular),
    );
  }

  private static normalizar(valor: unknown): string | undefined {
    if (typeof valor !== 'string') {
      return undefined;
    }

    const recortado = valor.trim();

    return recortado.length === 0 ? undefined : recortado;
  }
}
