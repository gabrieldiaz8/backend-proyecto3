import {
  NumeroSerieInvalido,
  PesoInvalido,
  RepeticionesInvalidas,
} from './errors/registro.errors';
import { SerieRealizada } from './serie-realizada';

describe('SerieRealizada', () => {
  it.each([
    [12.5, 8, 12.5, 8],
    [12.5, undefined, 12.5, null],
    [null, 8, null, 8],
    [0, null, 0, null],
  ])(
    'conserva peso %s y repeticiones %s',
    (peso, repeticiones, kg, cantidad) => {
      const serie = SerieRealizada.crear({ numero: 1, peso, repeticiones });

      expect(serie.numero).toBe(1);
      expect(serie.peso?.valor ?? null).toBe(kg);
      expect(serie.repeticiones?.valor ?? null).toBe(cantidad);
      expect(serie.tieneDatos).toBe(true);
    },
  );

  it('identifica una serie sin datos', () => {
    const serie = SerieRealizada.crear({ numero: 2 });

    expect(serie.peso).toBeNull();
    expect(serie.repeticiones).toBeNull();
    expect(serie.tieneDatos).toBe(false);
  });

  it.each([0, -1, 1.5, NaN, Infinity])('rechaza el número %s', (numero) => {
    expect(() => SerieRealizada.crear({ numero })).toThrow(NumeroSerieInvalido);
  });

  it('valida el peso mediante Peso', () => {
    expect(() => SerieRealizada.crear({ numero: 1, peso: 2.345 })).toThrow(
      PesoInvalido,
    );
  });

  it('valida las repeticiones mediante Repeticiones', () => {
    expect(() => SerieRealizada.crear({ numero: 1, repeticiones: 0 })).toThrow(
      RepeticionesInvalidas,
    );
  });
});
