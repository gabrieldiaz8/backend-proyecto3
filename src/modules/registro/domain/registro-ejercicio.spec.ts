import { NumeroSerieDuplicado } from './errors/registro.errors';
import { RegistroEjercicio } from './registro-ejercicio';
import { SerieRealizada } from './serie-realizada';

const crearPlan = () => ({
  semana: 3,
  rir: 2,
  series: [{ numero: 1, repeticiones: 10 }],
});

const crearRegistro = (series: readonly SerieRealizada[] = []) =>
  RegistroEjercicio.crear({
    ejercicioRutinaId: 31,
    ejercicioBancoId: 8,
    plan: crearPlan(),
    series,
  });

const serieConPeso = (numero: number) =>
  SerieRealizada.crear({ numero, peso: 0 });

describe('RegistroEjercicio', () => {
  it('conserva sus referencias y el plan copiado', () => {
    const registro = crearRegistro();

    expect(registro.ejercicioRutinaId).toBe(31);
    expect(registro.ejercicioBancoId).toBe(8);
    expect(registro.plan).toEqual(crearPlan());
    expect(registro.observacion).toBeNull();
  });

  it('admite plan null y conserva la observación recibida', () => {
    const registro = RegistroEjercicio.crear({
      ejercicioRutinaId: 31,
      ejercicioBancoId: 8,
      plan: null,
      series: [],
      observacion: 'Molestia previa',
    });
    registro.reemplazarSeries([serieConPeso(1)]);

    expect(registro.plan).toBeNull();
    expect(registro.observacion).toBe('Molestia previa');
  });

  it('omite series vacías, conserva saltos y ordena por número', () => {
    const entrada = [
      serieConPeso(3),
      SerieRealizada.crear({ numero: 2 }),
      serieConPeso(1),
    ];
    const registro = crearRegistro(entrada);

    expect(registro.series.map(({ numero }) => numero)).toEqual([1, 3]);
    expect(entrada.map(({ numero }) => numero)).toEqual([3, 2, 1]);
  });

  it('reemplaza las series y permite eliminarlas todas', () => {
    const registro = crearRegistro([serieConPeso(1)]);

    registro.reemplazarSeries([
      serieConPeso(5),
      SerieRealizada.crear({ numero: 2 }),
      serieConPeso(3),
    ]);
    expect(registro.series.map(({ numero }) => numero)).toEqual([3, 5]);

    registro.reemplazarSeries([SerieRealizada.crear({ numero: 5 })]);
    expect(registro.series).toEqual([]);
  });

  it('rechaza números duplicados al crear, incluso en series vacías', () => {
    expect(() =>
      crearRegistro([serieConPeso(1), SerieRealizada.crear({ numero: 1 })]),
    ).toThrow(NumeroSerieDuplicado);
  });

  it('rechaza un reemplazo con números duplicados y conserva lo guardado', () => {
    const registro = crearRegistro([serieConPeso(1)]);

    expect(() =>
      registro.reemplazarSeries([serieConPeso(2), serieConPeso(2)]),
    ).toThrow(NumeroSerieDuplicado);
    expect(registro.series.map(({ numero }) => numero)).toEqual([1]);
  });

  it('aísla y congela el plan completo al reemplazar las series realizadas', () => {
    const plan = crearPlan();
    const registro = RegistroEjercicio.crear({
      ejercicioRutinaId: 31,
      ejercicioBancoId: 8,
      plan,
      series: [],
    });
    const copia = registro.plan!;

    plan.semana = 7;
    plan.series[0].repeticiones = 99;
    plan.series.push({ numero: 2, repeticiones: 1 });
    registro.reemplazarSeries([
      SerieRealizada.crear({ numero: 1, repeticiones: 5 }),
    ]);

    expect(registro.plan).toBe(copia);
    expect(copia).toEqual(crearPlan());
    expect(Object.isFrozen(copia)).toBe(true);
    expect(Object.isFrozen(copia.series)).toBe(true);
    expect(Object.isFrozen(copia.series[0])).toBe(true);
  });
});
