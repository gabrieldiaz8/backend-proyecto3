import { DomainError } from '../../common/domain/domain.error';
import { DiaEntrenamiento } from './dia-entrenamiento';
import { EjercicioRutina } from './ejercicio-rutina';
import {
  MENSAJE_REPETICIONES_DEMASIADO_ALTAS,
  MENSAJE_REPETICIONES_INVALIDAS,
  MENSAJE_RIR_INVALIDO,
  MENSAJE_SEMANA_INVALIDA,
} from './errors/configuracion-semanal.errors';
import { MENSAJE_EJERCICIO_NO_ENCONTRADO } from './errors/estructura.errors';
import { MENSAJE_RUTINA_FINALIZADA } from './errors/rutina.errors';
import { Rutina } from './rutina';
import type { DatosSemanaRutina } from './semana-rutina';
import type { DatosSeriePlanificada } from './serie-planificada';

const HOY = '2026-12-11';
const DURACION = 4;

// Fechas de inicio según la situación, con "hoy" fijo y 4 semanas.
const INICIO_FUTURA = '2026-12-20';
const INICIO_VIGENTE = '2026-12-07';
const INICIO_FINALIZADA = '2026-11-01';

const crearEjercicio = (
  id: number,
  orden: number,
  series: DatosSeriePlanificada[] = [],
  eliminado = false,
) =>
  EjercicioRutina.reconstituir({
    id,
    ejercicioBancoId: id + 100,
    orden,
    descansoSegundos: null,
    indicaciones: null,
    eliminado,
    series,
  });

// Día 1 con los ejercicios 11 y 12 (el 11 con series en las semanas 1 y 2) y
// el 13 eliminado; día 2 con el ejercicio 21; día 3 eliminado con el 31.
const crearRutina = (
  fechaInicio: string | null = null,
  semanas: DatosSemanaRutina[] = [],
): Rutina =>
  Rutina.reconstituir({
    id: 7,
    alumnoId: 3,
    nombre: 'Fuerza',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: DURACION,
    estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
    semanas,
    dias: [
      DiaEntrenamiento.reconstituir({
        id: 1,
        nombre: 'Día Pierna',
        orden: 1,
        eliminado: false,
        ejercicios: [
          crearEjercicio(11, 1, [
            { id: 101, semana: 1, numero: 2, repeticiones: 10 },
            { id: 102, semana: 1, numero: 1, repeticiones: 12 },
            { id: 103, semana: 2, numero: 1, repeticiones: 8 },
          ]),
          crearEjercicio(12, 2),
          crearEjercicio(13, 3, [], true),
        ],
      }),
      DiaEntrenamiento.reconstituir({
        id: 2,
        nombre: 'Día Pecho',
        orden: 2,
        eliminado: false,
        ejercicios: [crearEjercicio(21, 1)],
      }),
      DiaEntrenamiento.reconstituir({
        id: 3,
        nombre: 'Día quitado',
        orden: 1,
        eliminado: true,
        ejercicios: [crearEjercicio(31, 1, [], true)],
      }),
    ],
  });

const ejercicio = (rutina: Rutina, id: number) => {
  const encontrado = rutina.todosLosDias
    .flatMap((dia) => dia.todosLosEjercicios)
    .find((candidato) => candidato.id === id);

  if (!encontrado) {
    throw new Error(`Falta el ejercicio ${id}`);
  }

  return encontrado;
};

const series = (rutina: Rutina, ejercicioId: number, semana: number) =>
  ejercicio(rutina, ejercicioId).seriesDeSemana(semana);

const esperarError = (
  operacion: () => void,
  tipo: DomainError['tipo'],
  mensaje: string,
): void => {
  let error: unknown;

  try {
    operacion();
  } catch (capturado) {
    error = capturado;
  }

  expect(error).toBeInstanceOf(DomainError);
  expect((error as DomainError).tipo).toBe(tipo);
  expect((error as DomainError).message).toBe(mensaje);
};

describe('Rutina: configuración semanal', () => {
  describe('seriesDeSemana y rirDeSemana', () => {
    it('US-07: devuelve las series de la semana ordenadas por número', () => {
      expect(series(crearRutina(), 11, 1)).toEqual([
        { numero: 1, repeticiones: 12 },
        { numero: 2, repeticiones: 10 },
      ]);
    });

    it('US-07: una semana sin configuración devuelve lista vacía y RIR null', () => {
      const rutina = crearRutina();

      expect(series(rutina, 11, 3)).toEqual([]);
      expect(series(rutina, 12, 1)).toEqual([]);
      expect(rutina.rirDeSemana(3)).toBeNull();
    });
  });

  describe('configurarSeries', () => {
    it('US-07: reemplaza las series de esa semana y numera según la posición', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, 1, [15, 12, 10], HOY);

      expect(series(rutina, 11, 1)).toEqual([
        { numero: 1, repeticiones: 15 },
        { numero: 2, repeticiones: 12 },
        { numero: 3, repeticiones: 10 },
      ]);
    });

    it('US-07: conserva el id de las series que siguen y deja sin id las nuevas', () => {
      const rutina = crearRutina();
      const [primera, segunda] = ejercicio(rutina, 11)
        .series.filter(({ semana }) => semana === 1)
        .sort((a, b) => a.numero - b.numero);

      rutina.configurarSeries(11, 1, [15, 12, 10], HOY);

      expect(
        ejercicio(rutina, 11)
          .series.filter(({ semana }) => semana === 1)
          .map(({ id, numero }) => [id, numero]),
      ).toEqual([
        [primera.id, 1],
        [segunda.id, 2],
        [null, 3],
      ]);
    });

    it('US-07: no reutiliza ids de otra semana', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, 3, [10], HOY);

      expect(
        ejercicio(rutina, 11)
          .series.filter(({ semana }) => semana === 3)
          .map(({ id }) => id),
      ).toEqual([null]);
    });

    it('US-07: quitar una serie es enviar la lista sin ella', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, 1, [10], HOY);

      expect(series(rutina, 11, 1)).toEqual([{ numero: 1, repeticiones: 10 }]);
    });

    it('US-07: una lista vacía deja la semana del ejercicio sin series', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, 1, [], HOY);

      expect(series(rutina, 11, 1)).toEqual([]);
    });

    it('US-07: repetir el mismo envío deja el mismo estado', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(12, 3, [8, 8], HOY);
      rutina.configurarSeries(12, 3, [8, 8], HOY);

      expect(series(rutina, 12, 3)).toEqual([
        { numero: 1, repeticiones: 8 },
        { numero: 2, repeticiones: 8 },
      ]);
    });

    it('US-07: no afecta otras semanas ni otros ejercicios', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, 1, [5], HOY);

      expect(series(rutina, 11, 2)).toEqual([{ numero: 1, repeticiones: 8 }]);
      expect(series(rutina, 12, 1)).toEqual([]);
      expect(series(rutina, 21, 1)).toEqual([]);
    });

    it('US-07: conserva los demás datos del ejercicio y del día', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(12, 2, [10], HOY);

      expect(rutina.dias.map((dia) => dia.id)).toEqual([1, 2]);
      expect(
        rutina.dias[0].ejercicios.map(({ id, orden }) => [id, orden]),
      ).toEqual([
        [11, 1],
        [12, 2],
      ]);
      expect(ejercicio(rutina, 13).eliminado).toBe(true);
    });

    it('US-07: acepta 1 y 1000 repeticiones', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(12, 1, [1, 1000], HOY);

      expect(series(rutina, 12, 1)).toEqual([
        { numero: 1, repeticiones: 1 },
        { numero: 2, repeticiones: 1000 },
      ]);
    });

    it('US-07: rechaza más de 1000 repeticiones y no guarda ninguna serie', () => {
      const rutina = crearRutina();

      esperarError(
        () => rutina.configurarSeries(12, 1, [10, 1001], HOY),
        'VALIDACION',
        MENSAJE_REPETICIONES_DEMASIADO_ALTAS,
      );
      expect(series(rutina, 12, 1)).toEqual([]);
    });

    it('US-07: acepta la última semana de la rutina', () => {
      const rutina = crearRutina();

      rutina.configurarSeries(11, DURACION, [6], HOY);

      expect(series(rutina, 11, DURACION)).toEqual([
        { numero: 1, repeticiones: 6 },
      ]);
    });

    it.each([
      ['cero', 0],
      ['negativas', -3],
      ['decimales', 8.5],
      ['ausentes', undefined],
      ['nulas', null],
      ['como texto', '10'],
    ])(
      'US-07: rechaza repeticiones %s y no guarda ninguna serie',
      (_caso, invalida) => {
        const rutina = crearRutina();

        esperarError(
          () => rutina.configurarSeries(11, 1, [10, invalida], HOY),
          'VALIDACION',
          MENSAJE_REPETICIONES_INVALIDAS,
        );
        expect(series(rutina, 11, 1)).toEqual([
          { numero: 1, repeticiones: 12 },
          { numero: 2, repeticiones: 10 },
        ]);
      },
    );

    it.each([
      ['0', 0],
      ['mayor que la duración', DURACION + 1],
      ['negativa', -1],
      ['decimal', 1.5],
      ['como texto', '1'],
    ])('US-07: rechaza la semana %s', (_caso, semana) => {
      const rutina = crearRutina();

      esperarError(
        () => rutina.configurarSeries(11, semana, [10], HOY),
        'VALIDACION',
        MENSAJE_SEMANA_INVALIDA,
      );
    });

    it.each([
      ['inexistente', 99],
      ['quitado', 13],
      ['de un día quitado', 31],
    ])('US-07: rechaza un ejercicio %s', (_caso, ejercicioId) => {
      const rutina = crearRutina();

      esperarError(
        () => rutina.configurarSeries(ejercicioId, 1, [10], HOY),
        'NO_ENCONTRADO',
        MENSAJE_EJERCICIO_NO_ENCONTRADO,
      );
    });
  });

  describe('configurarRir', () => {
    it('US-07: fija el RIR de la semana y lo cambia', () => {
      const rutina = crearRutina();

      rutina.configurarRir(1, 2, HOY);
      expect(rutina.rirDeSemana(1)).toBe(2);

      rutina.configurarRir(1, 3, HOY);
      expect(rutina.rirDeSemana(1)).toBe(3);
    });

    it('US-07: cambiar o borrar el RIR conserva el id de la semana', () => {
      const rutina = crearRutina(null, [{ id: 51, numero: 1, rir: 2 }]);

      rutina.configurarRir(1, 3, HOY);
      expect(rutina.semanas.map(({ id, numero }) => [id, numero])).toEqual([
        [51, 1],
      ]);

      rutina.configurarRir(1, null, HOY);
      expect(rutina.semanas.map(({ id, rir }) => [id, rir])).toEqual([
        [51, null],
      ]);
    });

    it('US-07: una semana nueva no tiene id', () => {
      const rutina = crearRutina();

      rutina.configurarRir(2, 1, HOY);

      expect(rutina.semanas.map(({ id }) => id)).toEqual([null]);
    });

    it('US-07: acepta RIR 0', () => {
      const rutina = crearRutina();

      rutina.configurarRir(2, 0, HOY);

      expect(rutina.rirDeSemana(2)).toBe(0);
    });

    it('US-07: null borra el RIR', () => {
      const rutina = crearRutina(null, [{ id: 51, numero: 1, rir: 2 }]);

      rutina.configurarRir(1, null, HOY);

      expect(rutina.rirDeSemana(1)).toBeNull();
    });

    it('US-07: el RIR de una semana no afecta a las otras', () => {
      const rutina = crearRutina(null, [{ id: 52, numero: 2, rir: 1 }]);

      rutina.configurarRir(1, 3, HOY);

      expect(rutina.rirDeSemana(1)).toBe(3);
      expect(rutina.rirDeSemana(2)).toBe(1);
      expect(rutina.rirDeSemana(3)).toBeNull();
    });

    it('US-07: repetir el mismo envío deja el mismo estado', () => {
      const rutina = crearRutina();

      rutina.configurarRir(1, 2, HOY);
      rutina.configurarRir(1, 2, HOY);

      expect(rutina.semanas.map(({ numero }) => numero)).toEqual([1]);
      expect(rutina.rirDeSemana(1)).toBe(2);
    });

    it.each([
      ['negativo', -1],
      ['decimal', 1.5],
      ['como texto', '2'],
      ['ausente', undefined],
    ])('US-07: rechaza un RIR %s y no lo cambia', (_caso, rir) => {
      const rutina = crearRutina(null, [{ id: 51, numero: 1, rir: 2 }]);

      esperarError(
        () => rutina.configurarRir(1, rir, HOY),
        'VALIDACION',
        MENSAJE_RIR_INVALIDO,
      );
      expect(rutina.rirDeSemana(1)).toBe(2);
    });

    it.each([
      ['0', 0],
      ['mayor que la duración', DURACION + 1],
      ['decimal', 2.5],
    ])('US-07: rechaza la semana %s', (_caso, semana) => {
      const rutina = crearRutina();

      esperarError(
        () => rutina.configurarRir(semana, 1, HOY),
        'VALIDACION',
        MENSAJE_SEMANA_INVALIDA,
      );
    });
  });

  describe('rutina editable (RN-08)', () => {
    it.each([
      ['un borrador', null],
      ['una rutina futura', INICIO_FUTURA],
      ['una rutina vigente', INICIO_VIGENTE],
    ])('US-07: acepta configurar sobre %s', (_caso, fechaInicio) => {
      const rutina = crearRutina(fechaInicio);

      rutina.configurarSeries(12, 1, [10], HOY);
      rutina.configurarRir(1, 2, HOY);

      expect(series(rutina, 12, 1)).toEqual([{ numero: 1, repeticiones: 10 }]);
      expect(rutina.rirDeSemana(1)).toBe(2);
    });

    it('US-07: rechaza configurar series o RIR sobre una rutina finalizada', () => {
      const rutina = crearRutina(INICIO_FINALIZADA);

      esperarError(
        () => rutina.configurarSeries(12, 1, [10], HOY),
        'VALIDACION',
        MENSAJE_RUTINA_FINALIZADA,
      );
      esperarError(
        () => rutina.configurarRir(1, 2, HOY),
        'VALIDACION',
        MENSAJE_RUTINA_FINALIZADA,
      );
      expect(series(rutina, 12, 1)).toEqual([]);
      expect(rutina.rirDeSemana(1)).toBeNull();
    });
  });

  describe('descartarSemanasPosteriores (RN-33)', () => {
    it('US-07: borra series y RIR de las semanas posteriores y conserva el resto', () => {
      const rutina = crearRutina(null, [
        { id: 51, numero: 1, rir: 3 },
        { id: 52, numero: 2, rir: 2 },
      ]);
      rutina.configurarSeries(12, 3, [10], HOY);

      rutina.descartarSemanasPosteriores(1);

      expect(series(rutina, 11, 1)).toHaveLength(2);
      expect(series(rutina, 11, 2)).toEqual([]);
      expect(series(rutina, 12, 3)).toEqual([]);
      expect(rutina.rirDeSemana(1)).toBe(3);
      expect(rutina.rirDeSemana(2)).toBeNull();
      expect(
        rutina.semanas.map(({ id, numero, rir }) => [id, numero, rir?.valor]),
      ).toEqual([
        [51, 1, 3],
        [52, 2, undefined],
      ]);
    });

    it('US-07: también descarta las series de los ejercicios quitados', () => {
      const rutina = Rutina.reconstituir({
        id: 7,
        alumnoId: 3,
        nombre: 'Fuerza',
        descripcion: null,
        fechaInicio: null,
        fechaInicioFijada: false,
        duracionSemanas: DURACION,
        estadoPublicacion: 'BORRADOR',
        dias: [
          DiaEntrenamiento.reconstituir({
            id: 1,
            nombre: 'Día Pierna',
            orden: 1,
            eliminado: false,
            ejercicios: [
              crearEjercicio(
                13,
                1,
                [{ id: 104, semana: 3, numero: 1, repeticiones: 10 }],
                true,
              ),
            ],
          }),
        ],
      });

      rutina.descartarSemanasPosteriores(2);

      expect(ejercicio(rutina, 13).series).toEqual([]);
    });

    it('US-10: valida la última semana registrada antes de descartar configuración', () => {
      const rutina = crearRutina('2026-11-23', [
        { id: 51, numero: 1, rir: 3 },
        { id: 54, numero: 4, rir: 1 },
      ]);
      rutina.configurarSeries(11, 4, [10], HOY);

      const modificada = rutina.cambiarDuracion(3, '2026-12-07', HOY);

      expect(modificada.duracionSemanas.valor).toBe(3);
      expect(ejercicio(modificada, 11).seriesDeSemana(4)).toEqual([]);
      expect(modificada.rirDeSemana(4)).toBeNull();
      expect(ejercicio(rutina, 11).seriesDeSemana(4)).toEqual([
        { numero: 1, repeticiones: 10 },
      ]);
      expect(rutina.rirDeSemana(4)).toBe(1);
    });
  });

  it('US-07: publicar conserva la configuración semanal', () => {
    const borrador = crearRutina(null, [{ id: 51, numero: 1, rir: 2 }]);

    const publicada = borrador.publicar(INICIO_FUTURA, false);

    expect(publicada.rirDeSemana(1)).toBe(2);
    expect(series(publicada, 11, 2)).toEqual([{ numero: 1, repeticiones: 8 }]);
  });
});
