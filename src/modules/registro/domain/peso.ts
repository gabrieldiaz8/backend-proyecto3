import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { PesoInvalido } from './errors/registro.errors';

export class Peso {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): Peso {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) {
      throw new PesoInvalido(ERROR_VALIDACION_POR_DEFECTO);
    }

    if (valor < 0) {
      throw new PesoInvalido();
    }

    // La representación del número evita errores al multiplicar por 100.
    const [significando, exponente = '0'] = valor.toString().split('e');
    const [, fraccion = ''] = significando.split('.');
    if (fraccion.length - Number(exponente) > 2) {
      throw new PesoInvalido(ERROR_VALIDACION_POR_DEFECTO);
    }

    return new Peso(valor);
  }
}
