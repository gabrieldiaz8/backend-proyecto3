import { DomainError } from '../../common/domain/domain.error';
import { DiaEntrenamiento } from './dia-entrenamiento';
import { EjercicioRutina } from './ejercicio-rutina';
import {
  MENSAJE_SEMANA_INVALIDA,
  MENSAJE_SIN_SEMANA_SIGUIENTE,
} from './errors/configuracion-semanal.errors';
import { MENSAJE_RUTINA_FINALIZADA } from './errors/rutina.errors';
import { Rutina } from './rutina';
import type { DatosSemanaRutina } from './semana-rutina';
import type { DatosSeriePlanificada } from './serie-planificada';

const HOY = '2026-12-12';
const DURACION = 4;

// Fechas de inicio según la situación, con "hoy" fijo y 4 semanas.
const INICIO_FUTURA = '2026-12-20';
const INICIO_VIGENTE = '2026-12-07';
const INICIO_FINALIZADA = '2026-11-01';

const serie = (
  id: number,
  semana: number,
  numero: number,
  repeticiones: number,
): DatosSeriePlanificada => ({ id, semana, numero, repeticiones });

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
    descansoSegundos: 90,
    indicaciones: null,
    eliminado,
    series,
  });

// RIR de las semanas 1 y 2 guardados.
const SEMANAS_CON_RIR: DatosSemanaRutina[] = [
  { id: 51, numero: 1, rir: 2 },
  { id: 52, numero: 2, rir: 1 },
];

// Día 1: el 11 y el 12 con series en las semanas 1 y 2, el 13 eliminado con
// series en la semana 1. Día 2: el 21 con series solo en la semana 3. Día 3
// eliminado, con el 31 (series en la semana 1).
const crearRutina = (
  fechaInicio: string | null = null,
  semanas: DatosSemanaRutina[] = SEMANAS_CON_RIR,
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
            serie(101, 1, 1, 12),
            serie(102, 1, 2, 10),
            serie(103, 2, 1, 8),
          ]),
          crearEjercicio(12, 2, [
            serie(104, 1, 1, 15),
            serie(105, 2, 1, 5),
            serie(106, 2, 2, 5),
            serie(107, 2, 3, 5),
          ]),
          crearEjercicio(13, 3, [serie(108, 1, 1, 20)], true),
        ],
      }),
      DiaEntrenamiento.reconstituir({
        id: 2,
        nombre: 'Día Pecho',
        orden: 2,
        eliminado: false,
        ejercicios: [crearEjercicio(21, 1, [serie(109, 3, 1, 6)])],
      }),
      DiaEntrenamiento.reconstituir({
        id: 3,
        nombre: 'Día quitado',
        orden: 1,
        eliminado: true,
        ejercicios: [crearEjercicio(31, 1, [serie(110, 1, 1, 30)], true)],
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

const repeticiones = (rutina: Rutina, ejercicioId: number, semana: number) =>
  series(rutina, ejercicioId, semana).map((actual) => actual.repeticiones);

// Toda la configuración semanal, para comparar estados completos.
const configuracion = (rutina: Rutina) => ({
  series: rutina.todosLosDias
    .flatMap((dia) => dia.todosLosEjercicios)
    .map((actual) => ({
      id: actual.id,
      series: actual.series.map(({ id, semana, numero, repeticiones }) => ({
        id,
        semana,
        numero,
        repeticiones: repeticiones.valor,
      })),
    })),
  semanas: rutina.semanas.map(({ id, numero, rir }) => ({
    id,
    numero,
    rir: rir?.valor ?? null,
  })),
});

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

describe('Rutina: copiar una semana a la siguiente', () => {
  describe('copiarSemanaASiguiente', () => {
    it('US-08: copia las series de cada ejercicio de la semana de origen a la siguiente', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(series(rutina, 11, 2)).toEqual([
        { numero: 1, repeticiones: 12 },
        { numero: 2, repeticiones: 10 },
      ]);
      expect(series(rutina, 12, 2)).toEqual([{ numero: 1, repeticiones: 15 }]);
    });

    it('US-08: copia el RIR de la semana de origen y conserva la semana de destino', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(rutina.rirDeSemana(2)).toBe(2);
      expect(rutina.semanas.find(({ numero }) => numero === 2)?.id).toBe(52);
    });

    it('US-08: crea la semana de destino si el origen tiene RIR y el destino no', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(2, HOY);

      expect(rutina.rirDeSemana(3)).toBe(1);
      expect(rutina.semanas.find(({ numero }) => numero === 3)?.id).toBeNull();
    });

    it('US-08: reemplaza las series del destino y conserva el id de las que siguen', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      // El 12 tenía tres series en la semana 2 y queda con una sola.
      expect(
        ejercicio(rutina, 12)
          .series.filter(({ semana }) => semana === 2)
          .map(({ id, numero }) => ({ id, numero })),
      ).toEqual([{ id: 105, numero: 1 }]);
      expect(
        ejercicio(rutina, 11)
          .series.filter(({ semana }) => semana === 2)
          .map(({ id, numero }) => ({ id, numero })),
      ).toEqual([
        { id: 103, numero: 1 },
        { id: null, numero: 2 },
      ]);
    });

    it('US-08: un ejercicio sin series en el origen deja el destino sin series', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(2, HOY);

      // El 21 no tiene series en la semana 2: su semana 3 queda vacía.
      expect(series(rutina, 21, 3)).toEqual([]);
    });

    it('US-08: un origen sin RIR deja el destino sin RIR, sin borrar la semana', () => {
      const rutina = crearRutina(null, [{ id: 52, numero: 2, rir: 1 }]);

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(rutina.rirDeSemana(2)).toBeNull();
      expect(rutina.semanas.map(({ id, numero }) => ({ id, numero }))).toEqual([
        { id: 52, numero: 2 },
      ]);
    });

    it('US-08: si ni el origen ni el destino tienen RIR, no crea la semana', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(3, HOY);

      expect(rutina.semanas.map(({ numero }) => numero)).toEqual([1, 2]);
      expect(rutina.rirDeSemana(4)).toBeNull();
    });

    it('US-08: la semana de origen no cambia', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(
        ejercicio(rutina, 11)
          .series.filter(({ semana }) => semana === 1)
          .map(({ id, numero }) => ({ id, numero })),
      ).toEqual([
        { id: 101, numero: 1 },
        { id: 102, numero: 2 },
      ]);
      expect(repeticiones(rutina, 11, 1)).toEqual([12, 10]);
      expect(repeticiones(rutina, 12, 1)).toEqual([15]);
      expect(rutina.rirDeSemana(1)).toBe(2);
    });

    it('US-08: las demás semanas no cambian', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(repeticiones(rutina, 21, 3)).toEqual([6]);
      expect(repeticiones(rutina, 11, 3)).toEqual([]);
      expect(rutina.rirDeSemana(3)).toBeNull();
      expect(rutina.rirDeSemana(4)).toBeNull();
    });

    it('US-08: no copia los ejercicios quitados ni los de días quitados', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(series(rutina, 13, 2)).toEqual([]);
      expect(series(rutina, 31, 2)).toEqual([]);
      expect(repeticiones(rutina, 13, 1)).toEqual([20]);
      expect(repeticiones(rutina, 31, 1)).toEqual([30]);
    });

    it('US-08: conserva los demás datos de los ejercicios y los días', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);

      const copiado = ejercicio(rutina, 11);
      expect(copiado.ejercicioBancoId).toBe(111);
      expect(copiado.orden).toBe(1);
      expect(copiado.descansoSegundos?.valor).toBe(90);
      expect(rutina.dias.map(({ id }) => id)).toEqual([1, 2]);
      expect(rutina.todosLosDias).toHaveLength(3);
    });

    it('US-08: copiar dos veces deja el mismo estado', () => {
      const rutina = crearRutina();

      rutina.copiarSemanaASiguiente(1, HOY);
      const despuesDeUna = configuracion(rutina);
      rutina.copiarSemanaASiguiente(1, HOY);

      expect(configuracion(rutina)).toEqual(despuesDeUna);
    });
  });

  describe('semanas inválidas', () => {
    it('US-08: no se puede copiar desde la última semana y no cambia nada', () => {
      const rutina = crearRutina();
      const antes = configuracion(rutina);

      esperarError(
        () => rutina.copiarSemanaASiguiente(DURACION, HOY),
        'VALIDACION',
        MENSAJE_SIN_SEMANA_SIGUIENTE,
      );
      expect(configuracion(rutina)).toEqual(antes);
    });

    it.each([
      ['0', 0],
      ['negativa', -1],
      ['mayor que la duración', DURACION + 1],
      ['decimal', 1.5],
      ['como texto', '1'],
      ['null', null],
    ])(
      'US-08: rechaza una semana de origen %s y no cambia nada',
      (_caso, semana) => {
        const rutina = crearRutina();
        const antes = configuracion(rutina);

        esperarError(
          () => rutina.copiarSemanaASiguiente(semana, HOY),
          'VALIDACION',
          MENSAJE_SEMANA_INVALIDA,
        );
        expect(configuracion(rutina)).toEqual(antes);
      },
    );
  });

  describe('rutina editable (RN-08)', () => {
    it.each([
      ['un borrador', null],
      ['una rutina futura', INICIO_FUTURA],
      ['una rutina vigente', INICIO_VIGENTE],
    ])('US-08: acepta copiar sobre %s', (_caso, fechaInicio) => {
      const rutina = crearRutina(fechaInicio);

      rutina.copiarSemanaASiguiente(1, HOY);

      expect(repeticiones(rutina, 12, 2)).toEqual([15]);
      expect(rutina.rirDeSemana(2)).toBe(2);
    });

    it('US-08: rechaza copiar sobre una rutina finalizada y no cambia nada', () => {
      const rutina = crearRutina(INICIO_FINALIZADA);
      const antes = configuracion(rutina);

      esperarError(
        () => rutina.copiarSemanaASiguiente(1, HOY),
        'VALIDACION',
        MENSAJE_RUTINA_FINALIZADA,
      );
      expect(configuracion(rutina)).toEqual(antes);
    });
  });
});
