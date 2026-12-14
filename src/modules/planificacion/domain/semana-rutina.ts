import {
  RirInvalido,
  SemanaInvalida,
} from './errors/configuracion-semanal.errors';

// Semana de la rutina: entre 1 y la duración de la rutina.
export class Semana {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown, duracionSemanas: number): Semana {
    if (
      typeof valor !== 'number' ||
      !Number.isInteger(valor) ||
      valor < 1 ||
      valor > duracionSemanas
    ) {
      throw new SemanaInvalida();
    }

    return new Semana(valor);
  }
}

// RN-32: entero mayor o igual a 0. Es opcional: null lo borra.
export class Rir {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): Rir | null {
    if (valor === null) {
      return null;
    }

    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 0) {
      throw new RirInvalido();
    }

    return new Rir(valor);
  }
}

export interface DatosSemanaRutina {
  id: number;
  numero: number;
  rir: number | null;
}

// RN-22: el RIR es único por semana y común a todos los ejercicios. El id es
// null hasta que se guarda.
export class SemanaRutina {
  private constructor(
    public readonly id: number | null,
    public readonly numero: number,
    public readonly rir: Rir | null,
  ) {}

  // Con id, cambia el RIR de una semana ya guardada.
  static crear(
    numero: number,
    rir: unknown,
    id: number | null = null,
  ): SemanaRutina {
    return new SemanaRutina(id, numero, Rir.crear(rir));
  }

  static reconstituir(datos: DatosSemanaRutina): SemanaRutina {
    return SemanaRutina.crear(datos.numero, datos.rir, datos.id);
  }
}
