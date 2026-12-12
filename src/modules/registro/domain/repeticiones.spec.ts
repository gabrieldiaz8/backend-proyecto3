import { RepeticionesInvalidas } from './errors/registro.errors';
import { Repeticiones } from './repeticiones';

describe('Repeticiones', () => {
  it.each([1, 12])('conserva %s repeticiones', (valor) => {
    expect(Repeticiones.crear(valor).valor).toBe(valor);
  });

  it.each([0, -1, 1.5, NaN, Infinity, -Infinity, null, undefined, '1'])(
    'rechaza %s con el mensaje de RN-32',
    (valor) => {
      expect(() => Repeticiones.crear(valor)).toThrow(RepeticionesInvalidas);
      expect(() => Repeticiones.crear(valor)).toThrow(
        'Las repeticiones deben ser un número entero mayor a 0.',
      );
    },
  );
});
