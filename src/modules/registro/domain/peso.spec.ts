import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { PesoInvalido } from './errors/registro.errors';
import { Peso } from './peso';

describe('Peso', () => {
  it.each([0, 25, 12.5, 1.15, 0.01, 1e21])('conserva %s kg', (valor) => {
    expect(Peso.crear(valor).valor).toBe(valor);
  });

  it('rechaza un peso negativo con el mensaje de RN-32', () => {
    expect(() => Peso.crear(-1)).toThrow(
      new PesoInvalido('El peso no puede ser negativo.'),
    );
  });

  it.each([1.001, 1e-7, NaN, Infinity, -Infinity, null, undefined, '0'])(
    'rechaza %s',
    (valor) => {
      expect(() => Peso.crear(valor)).toThrow(
        new PesoInvalido(ERROR_VALIDACION_POR_DEFECTO),
      );
    },
  );
});
