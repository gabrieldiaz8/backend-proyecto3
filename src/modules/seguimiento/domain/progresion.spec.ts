import { calcularPesoMaximoPorFecha } from './progresion';

const PRIMERA_FECHA = '2026-11-30';
const SEGUNDA_FECHA = '2026-12-02';
const TERCERA_FECHA = '2027-01-01';

describe('calcularPesoMaximoPorFecha', () => {
  it('devuelve un arreglo vacío si no recibe pesos', () => {
    expect(calcularPesoMaximoPorFecha([])).toEqual([]);
  });

  it.each([25, 0, -5])('conserva un único peso finito (%s)', (peso) => {
    expect(
      calcularPesoMaximoPorFecha([{ fecha: PRIMERA_FECHA, peso }]),
    ).toEqual([{ fecha: PRIMERA_FECHA, pesoMaximo: peso }]);
  });

  it('retiene un solo máximo por fecha sin redondear pesos decimales', () => {
    expect(
      calcularPesoMaximoPorFecha(
        [50.75, null, 0, 50.75, 49.95].map((peso) => ({
          fecha: PRIMERA_FECHA,
          peso,
        })),
      ),
    ).toEqual([{ fecha: PRIMERA_FECHA, pesoMaximo: 50.75 }]);
  });

  it('ordena los máximos diarios sin acumularlos ni completar fechas faltantes', () => {
    const pesos = Object.freeze([
      Object.freeze({ fecha: TERCERA_FECHA, peso: 25 }),
      Object.freeze({ fecha: SEGUNDA_FECHA, peso: null }),
      Object.freeze({ fecha: PRIMERA_FECHA, peso: 60 }),
      Object.freeze({ fecha: TERCERA_FECHA, peso: 30 }),
      Object.freeze({ fecha: PRIMERA_FECHA, peso: 55 }),
      Object.freeze({ fecha: PRIMERA_FECHA, peso: null }),
    ]);

    expect(calcularPesoMaximoPorFecha(pesos)).toEqual([
      { fecha: PRIMERA_FECHA, pesoMaximo: 60 },
      { fecha: TERCERA_FECHA, pesoMaximo: 30 },
    ]);
  });

  it('devuelve un arreglo vacío si todos los pesos son nulos', () => {
    expect(
      calcularPesoMaximoPorFecha([
        { fecha: PRIMERA_FECHA, peso: null },
        { fecha: SEGUNDA_FECHA, peso: null },
      ]),
    ).toEqual([]);
  });

  it('omite los pesos no finitos y conserva el cero de esa misma fecha', () => {
    expect(
      calcularPesoMaximoPorFecha(
        [NaN, Infinity, 0, -Infinity].map((peso) => ({
          fecha: PRIMERA_FECHA,
          peso,
        })),
      ),
    ).toEqual([{ fecha: PRIMERA_FECHA, pesoMaximo: 0 }]);
  });

  it('devuelve un arreglo vacío si todos los pesos son no finitos', () => {
    expect(
      calcularPesoMaximoPorFecha([
        { fecha: PRIMERA_FECHA, peso: NaN },
        { fecha: SEGUNDA_FECHA, peso: Infinity },
        { fecha: TERCERA_FECHA, peso: -Infinity },
      ]),
    ).toEqual([]);
  });
});
