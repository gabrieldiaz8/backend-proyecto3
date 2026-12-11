import {
  MENSAJE_REPETICIONES_DEMASIADO_ALTAS,
  RepeticionesInvalidas,
} from './errors/configuracion-semanal.errors';

const MAX_REPETICIONES = 1000;

// RN-32: entero entre 1 y 1000.
export class Repeticiones {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): Repeticiones {
    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 1) {
      throw new RepeticionesInvalidas();
    }

    if (valor > MAX_REPETICIONES) {
      throw new RepeticionesInvalidas(MENSAJE_REPETICIONES_DEMASIADO_ALTAS);
    }

    return new Repeticiones(valor);
  }
}

export interface DatosSeriePlanificada {
  semana: number;
  numero: number;
  repeticiones: number;
}

// Repeticiones objetivo de una serie de un ejercicio en una semana de la rutina.
// El número de serie sale de su posición en la lista de esa semana.
export class SeriePlanificada {
  private constructor(
    public readonly semana: number,
    public readonly numero: number,
    public readonly repeticiones: Repeticiones,
  ) {}

  static crear(
    semana: number,
    numero: number,
    repeticiones: unknown,
  ): SeriePlanificada {
    return new SeriePlanificada(
      semana,
      numero,
      Repeticiones.crear(repeticiones),
    );
  }

  static reconstituir(datos: DatosSeriePlanificada): SeriePlanificada {
    return SeriePlanificada.crear(
      datos.semana,
      datos.numero,
      datos.repeticiones,
    );
  }
}
