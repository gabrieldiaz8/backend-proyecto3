import { RepeticionesInvalidas } from './errors/registro.errors';

export class Repeticiones {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): Repeticiones {
    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor <= 0) {
      throw new RepeticionesInvalidas();
    }

    return new Repeticiones(valor);
  }
}
