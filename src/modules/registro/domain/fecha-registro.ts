import { FechaRegistroInvalida } from './errors/registro.errors';

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export class FechaRegistro {
  private constructor(public readonly valor: string) {}

  static crear(valor: unknown, hoy: string): FechaRegistro {
    if (
      typeof valor !== 'string' ||
      valor.length !== 10 ||
      !FORMATO_FECHA.test(valor)
    ) {
      throw new FechaRegistroInvalida();
    }

    const fecha = new Date(`${valor}T00:00:00Z`);
    if (
      !Number.isFinite(fecha.getTime()) ||
      fecha.toISOString().slice(0, 10) !== valor
    ) {
      throw new FechaRegistroInvalida();
    }

    if (valor > hoy) {
      throw new FechaRegistroInvalida(
        'No se puede registrar un entrenamiento con fecha futura.',
      );
    }

    return new FechaRegistro(valor);
  }
}
