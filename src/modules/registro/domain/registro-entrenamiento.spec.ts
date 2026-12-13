import {
  FechaRegistroInvalida,
  NumeroSerieDuplicado,
  PesoInvalido,
  RepeticionesInvalidas,
} from './errors/registro.errors';
import { RegistroEntrenamiento } from './registro-entrenamiento';
import { SerieRealizada } from './serie-realizada';

const fecha = '2026-11-20';
const plan = () => ({
  semana: 3,
  rir: 2,
  series: [{ numero: 1, repeticiones: 10 }],
});
const ejercicioPlanificado = { ejercicioRutinaId: 31, ejercicioBancoId: 8 };
const datos = { alumnoId: 4, diaId: 5, fecha };
const activos = new Map([
  [31, 8],
  [32, 9],
  [33, 10],
]);
const historial = [31, 32, 34].map((ejercicioRutinaId) => ({
  ejercicioRutinaId,
  ejercicioBancoId: ejercicioRutinaId - 23,
  plan: plan(),
  series: [
    SerieRealizada.crear({ numero: 1, peso: 55 }),
    SerieRealizada.crear({ numero: 2, repeticiones: 10 }),
  ],
  observacion: 'Molestia previa',
}));
const reconstituir = () =>
  RegistroEntrenamiento.reconstituir({
    ...datos,
    id: 77,
    observacionGeneral: 'Entrenamiento registrado',
    ejercicios: historial,
  });

describe('RegistroEntrenamiento', () => {
  it('crea un registro sin identidad persistida y copia el plan de la semana', () => {
    const entrada = plan();
    const registro = RegistroEntrenamiento.crear(
      {
        ...datos,
        ejercicios: [{ ...ejercicioPlanificado, plan: entrada }],
      },
      fecha,
    );

    expect(registro).toMatchObject({
      ...datos,
      fecha: { valor: fecha },
      id: null,
      observacionGeneral: null,
    });
    expect(registro.ejercicios).toEqual([
      { ...ejercicioPlanificado, plan: plan(), observacion: null, series: [] },
    ]);
    expect(entrada).toEqual(plan());
    entrada.series[0].repeticiones = 99;
    expect(registro.ejercicios[0].plan).toEqual(plan());
  });

  it('rechaza una fecha posterior a hoy', () => {
    expect(() =>
      RegistroEntrenamiento.crear({ ...datos, ejercicios: [] }, '2026-11-19'),
    ).toThrow(FechaRegistroInvalida);
  });

  it('establece al crear, corrige y borra la observación general', () => {
    const registro = RegistroEntrenamiento.crear(
      { ...datos, ejercicios: [], observacionGeneral: 'Observación inicial' },
      fecha,
    );
    expect(registro.observacionGeneral).toBe('Observación inicial');

    registro.aplicarCarga(new Map(), activos, {
      observacionGeneral: 'Observación corregida',
    });
    expect(registro.observacionGeneral).toBe('Observación corregida');

    registro.aplicarCarga(new Map(), activos, { observacionGeneral: null });
    expect(registro.observacionGeneral).toBeNull();
  });

  it('omite la cadena vacía al crear y al aplicar una carga', () => {
    const registro = RegistroEntrenamiento.crear(
      { ...datos, ejercicios: [], observacionGeneral: '' },
      fecha,
    );
    expect(registro.observacionGeneral).toBeNull();

    const existente = reconstituir();
    existente.aplicarCarga(
      new Map([
        [31, []],
        [33, []],
      ]),
      activos,
      {
        observacionGeneral: '',
        observacionesPorEjercicio: new Map([
          [31, ''],
          [33, ''],
        ]),
      },
    );
    expect(existente.observacionGeneral).toBe('Entrenamiento registrado');
    expect(existente.ejercicios[0].observacion).toBe('Molestia previa');
    expect(existente.ejercicios[3].observacion).toBeNull();
  });

  it('reconstituye identidad, fecha, observaciones y ejercicios históricos', () => {
    const registro = reconstituir();
    expect(registro).toMatchObject({
      ...datos,
      id: 77,
      fecha: { valor: fecha },
      observacionGeneral: 'Entrenamiento registrado',
    });
    expect(registro.ejercicios).toEqual(historial);
  });

  it('reemplaza la serie enviada y elimina la anterior omitida', () => {
    const registro = reconstituir();
    registro.aplicarCarga(
      new Map([[31, [{ numero: 1, repeticiones: 7 }]]]),
      activos,
    );
    expect(registro.ejercicios[0].series).toEqual([
      SerieRealizada.crear({ numero: 1, repeticiones: 7 }),
    ]);
  });

  it('vacía las series del ejercicio enviado sin series y conserva su plan', () => {
    const registro = reconstituir();
    registro.aplicarCarga(new Map([[31, []]]), activos);
    expect(registro.ejercicios[0]).toEqual({ ...historial[0], series: [] });
  });

  it('conserva los ejercicios activos que no se enviaron', () => {
    const registro = reconstituir();
    registro.aplicarCarga(new Map([[31, []]]), activos);
    expect(registro.ejercicios[1]).toEqual(historial[1]);
  });

  it('informa los ejercicios quitados y conserva sus datos aunque la carga omitida sea inválida', () => {
    const registro = reconstituir();
    const omitidos = registro.aplicarCarga(
      new Map([
        [31, []],
        [34, [{ numero: 0 }]],
        [35, []],
      ]),
      activos,
    );
    expect(omitidos).toEqual([34, 35]);
    expect(registro.ejercicios).toHaveLength(3);
    expect(registro.ejercicios[0].series).toEqual([]);
    expect(registro.ejercicios[2]).toEqual(historial[2]);
  });

  it('incorpora un ejercicio nuevo con plan null y la identidad del banco informada por los activos', () => {
    const registro = reconstituir();
    const serie = { numero: 1, peso: 20, ejercicioBancoId: 999 };
    registro.aplicarCarga(new Map([[33, [serie]]]), activos);
    expect(registro.ejercicios[3]).toEqual({
      ejercicioRutinaId: 33,
      ejercicioBancoId: 10,
      plan: null,
      observacion: null,
      series: [SerieRealizada.crear(serie)],
    });
  });

  it('conserva el mismo plan copiado y ambas observaciones durante la corrección', () => {
    const registro = reconstituir();
    const copia = registro.ejercicios[0].plan;
    registro.aplicarCarga(new Map([[31, [{ numero: 1, peso: 25 }]]]), activos);
    expect(registro.ejercicios[0].plan).toBe(copia);
    expect(copia).toEqual(plan());
    expect(registro.observacionGeneral).toBe('Entrenamiento registrado');
    expect(registro.ejercicios[0].observacion).toBe('Molestia previa');
  });

  it('aplica observaciones solo sobre ejercicios activos enviados y conserva los planes e identidades', () => {
    const registro = reconstituir();
    const planOriginal = registro.ejercicios[0].plan;
    const omitidos = registro.aplicarCarga(
      new Map([
        [31, [{ numero: 3, peso: 42 }]],
        [33, []],
        [34, []],
      ]),
      activos,
      {
        observacionesPorEjercicio: new Map([
          [31, 'Sin molestias'],
          [32, null],
          [33, 'Ejercicio nuevo'],
          [34, null],
        ]),
      },
    );

    expect(omitidos).toEqual([34]);
    expect(registro.id).toBe(77);
    expect(registro.ejercicios[0]).toEqual({
      ...historial[0],
      observacion: 'Sin molestias',
      series: [SerieRealizada.crear({ numero: 3, peso: 42 })],
    });
    expect(registro.ejercicios[0].plan).toBe(planOriginal);
    expect(registro.ejercicios[1]).toEqual(historial[1]);
    expect(registro.ejercicios[2]).toEqual(historial[2]);
    expect(registro.ejercicios[3]).toEqual({
      ejercicioRutinaId: 33,
      ejercicioBancoId: 10,
      plan: null,
      observacion: 'Ejercicio nuevo',
      series: [],
    });

    registro.aplicarCarga(new Map([[31, []]]), activos, {
      observacionesPorEjercicio: new Map([[31, null]]),
    });
    expect(registro.ejercicios[0].observacion).toBeNull();
    expect(registro.ejercicios[0].plan).toBe(planOriginal);
  });

  it('omite las series vacías y conserva el peso cero', () => {
    const registro = reconstituir();
    registro.aplicarCarga(
      new Map([
        [
          31,
          [
            { numero: 1, peso: null, repeticiones: null },
            { numero: 2, peso: 0 },
          ],
        ],
      ]),
      activos,
    );
    expect(registro.ejercicios[0].series).toEqual([
      SerieRealizada.crear({ numero: 2, peso: 0 }),
    ]);
  });

  it.each([
    { series: [{ numero: 1, peso: -1 }], error: PesoInvalido },
    { series: [{ numero: 1, repeticiones: 0 }], error: RepeticionesInvalidas },
    {
      series: [{ numero: 1, peso: 0 }, { numero: 1 }],
      error: NumeroSerieDuplicado,
    },
  ])(
    'aplica la carga de forma atómica ante $error.name',
    ({ series, error }) => {
      const registro = reconstituir();
      expect(() =>
        registro.aplicarCarga(
          new Map([
            [31, []],
            [33, [{ numero: 1, peso: 20 }]],
            [32, series],
          ]),
          activos,
          {
            observacionGeneral: null,
            observacionesPorEjercicio: new Map([
              [31, null],
              [33, 'Ejercicio nuevo'],
            ]),
          },
        ),
      ).toThrow(error);
      expect(registro.ejercicios).toEqual(historial);
      expect(registro.observacionGeneral).toBe('Entrenamiento registrado');
    },
  );
});
