import {
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import {
  MENSAJE_REPETICIONES_INVALIDAS,
  MENSAJE_RIR_INVALIDO,
  MENSAJE_SEMANA_INVALIDA,
} from '../../domain/errors/configuracion-semanal.errors';
import { MENSAJE_EJERCICIO_NO_ENCONTRADO } from '../../domain/errors/estructura.errors';
import {
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_NO_ENCONTRADA,
} from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { ConfigurarRirUseCase } from './configurar-rir.use-case';
import { ConfigurarSeriesUseCase } from './configurar-series.use-case';

const HOY = '2026-12-11';
const RUTINA_ID = 12;
const ALUMNO_ID = 3;
const ENTRENADOR_ID = 7;
const OTRO_ENTRENADOR_ID = 8;

// Con HOY = 2026-12-11: la que empezó el 2026-12-07 es vigente, la del
// 2026-12-21 es futura y la del 2026-01-05 (4 semanas) está finalizada.
const crearRutina = (fechaInicio: string | null = null): RutinaGuardada =>
  Rutina.reconstituir({
    id: RUTINA_ID,
    alumnoId: ALUMNO_ID,
    nombre: 'Hipertrofia 1',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
    semanas: [{ id: 51, numero: 1, rir: 2 }],
    dias: [
      DiaEntrenamiento.reconstituir({
        id: 1,
        nombre: 'Día A',
        orden: 1,
        eliminado: false,
        ejercicios: [
          EjercicioRutina.reconstituir({
            id: 11,
            ejercicioBancoId: 111,
            orden: 1,
            descansoSegundos: null,
            indicaciones: null,
            eliminado: false,
            series: [{ id: 71, semana: 1, numero: 1, repeticiones: 12 }],
          }),
        ],
      }),
    ],
  }) as RutinaGuardada;

class AlumnoEntrenadorFalso extends AlumnoEntrenadorPort {
  perteneceAlEntrenador(alumnoId: number, entrenadorId: number) {
    return Promise.resolve(
      alumnoId === ALUMNO_ID && entrenadorId === ENTRENADOR_ID,
    );
  }
}

// Devuelve siempre la misma rutina y registra lo que se guarda.
class RutinaRepositoryFalso extends RutinaRepository {
  guardadas: Rutina[] = [];

  constructor(private readonly rutina: RutinaGuardada) {
    super();
  }

  buscarPorId(id: number): Promise<RutinaGuardada | null> {
    return Promise.resolve(id === this.rutina.id ? this.rutina : null);
  }

  guardar(rutina: Rutina): Promise<RutinaGuardada> {
    this.guardadas.push(rutina);
    return Promise.resolve(rutina as RutinaGuardada);
  }

  guardarVarias(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }

  eliminarBorrador(): Promise<void> {
    return Promise.resolve();
  }

  buscarPorAlumno(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }

  buscarPublicadasPorAlumno(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }
}

const crearEscenario = (rutina: RutinaGuardada = crearRutina()) => {
  const repositorio = new RutinaRepositoryFalso(rutina);
  const alumnoEntrenador = new AlumnoEntrenadorFalso();
  const reloj = new RelojFijo(HOY);

  return {
    rutina,
    repositorio,
    series: new ConfigurarSeriesUseCase(alumnoEntrenador, repositorio, reloj),
    rir: new ConfigurarRirUseCase(alumnoEntrenador, repositorio, reloj),
  };
};

type Escenario = ReturnType<typeof crearEscenario>;

const base = { entrenadorId: ENTRENADOR_ID, rutinaId: RUTINA_ID };

const configurarSeries = (e: Escenario, extra: object = {}) =>
  e.series.ejecutar({
    ...base,
    ejercicioId: 11,
    semana: 2,
    series: [{ repeticiones: 10 }, { repeticiones: 8 }],
    ...extra,
  });

const configurarRir = (e: Escenario, extra: object = {}) =>
  e.rir.ejecutar({ ...base, semana: 2, rir: 1, ...extra });

const seriesDe = (rutina: Rutina, semana: number) =>
  rutina.dias[0].ejercicios[0].seriesDeSemana(semana);

const esperarError = async (
  promesa: Promise<unknown>,
  tipo: string,
  mensaje: string,
) => {
  await expect(promesa).rejects.toMatchObject({ tipo, message: mensaje });
};

describe('Casos de uso de configuración semanal (US-07)', () => {
  describe('comunes a series y RIR', () => {
    const operaciones = [
      ['configurar series', configurarSeries],
      ['configurar el RIR', configurarRir],
    ] as const;

    it.each(operaciones)(
      'US-07: %s responde 404 y no guarda si la rutina no existe',
      async (_caso, operacion) => {
        const escenario = crearEscenario();

        await esperarError(
          operacion(escenario, { rutinaId: 99 }),
          'NO_ENCONTRADO',
          MENSAJE_RUTINA_NO_ENCONTRADA,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      'US-07: %s responde 403 y no guarda si el alumno no es del entrenador',
      async (_caso, operacion) => {
        const escenario = crearEscenario();

        await esperarError(
          operacion(escenario, { entrenadorId: OTRO_ENTRENADOR_ID }),
          'SIN_PERMISO',
          ERROR_SIN_ACCESO_AL_ALUMNO,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
        expect(escenario.rutina.rirDeSemana(2)).toBeNull();
        expect(seriesDe(escenario.rutina, 2)).toEqual([]);
      },
    );

    it.each(operaciones)(
      'US-07: %s rechaza una rutina finalizada y no guarda (RN-08)',
      async (_caso, operacion) => {
        const escenario = crearEscenario(crearRutina('2026-01-05'));

        await esperarError(
          operacion(escenario),
          'VALIDACION',
          MENSAJE_RUTINA_FINALIZADA,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(
      operaciones.flatMap(([caso, operacion]) =>
        [
          ['un borrador', null],
          ['una rutina futura', '2026-12-21'],
          ['una rutina vigente', '2026-12-07'],
        ].map(([situacion, fecha]) => [caso, situacion, operacion, fecha]),
      ) as [string, string, typeof configurarRir, string | null][],
    )(
      'US-07: %s funciona sobre %s',
      async (_caso, _situacion, operacion, fechaInicio) => {
        const escenario = crearEscenario(crearRutina(fechaInicio));

        await operacion(escenario);

        expect(escenario.repositorio.guardadas).toHaveLength(1);
      },
    );

    it.each(operaciones)(
      'US-07: %s rechaza una semana fuera de la rutina y no guarda',
      async (_caso, operacion) => {
        const escenario = crearEscenario();

        await esperarError(
          operacion(escenario, { semana: 5 }),
          'VALIDACION',
          MENSAJE_SEMANA_INVALIDA,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );
  });

  describe('ConfigurarSeriesUseCase', () => {
    it('US-07: reemplaza las series del ejercicio en esa semana y guarda', async () => {
      const escenario = crearEscenario();

      await configurarSeries(escenario);

      const [guardada] = escenario.repositorio.guardadas;
      expect(seriesDe(guardada, 2)).toEqual([
        { numero: 1, repeticiones: 10 },
        { numero: 2, repeticiones: 8 },
      ]);
      expect(seriesDe(guardada, 1)).toEqual([{ numero: 1, repeticiones: 12 }]);
    });

    it('US-07: repetir el mismo envío deja el mismo estado', async () => {
      const escenario = crearEscenario();

      await configurarSeries(escenario);
      const despuesDelPrimero = seriesDe(escenario.rutina, 2);
      await configurarSeries(escenario);

      expect(seriesDe(escenario.rutina, 2)).toEqual(despuesDelPrimero);
    });

    it('US-07: una lista vacía deja la semana sin series', async () => {
      const escenario = crearEscenario();

      await configurarSeries(escenario, { semana: 1, series: [] });

      expect(seriesDe(escenario.repositorio.guardadas[0], 1)).toEqual([]);
    });

    it('US-07: solo toma las repeticiones; un peso u otro campo se ignora', async () => {
      const escenario = crearEscenario();

      await configurarSeries(escenario, {
        series: [{ repeticiones: 10, peso: 80, numero: 7 }],
      });

      expect(seriesDe(escenario.repositorio.guardadas[0], 2)).toEqual([
        { numero: 1, repeticiones: 10 },
      ]);
    });

    it.each([
      ['cero', [{ repeticiones: 0 }]],
      ['decimales', [{ repeticiones: 8.5 }]],
      ['ausentes', [{ repeticiones: 10 }, {}]],
      ['como texto', [{ repeticiones: '10' }]],
    ])(
      'US-07: rechaza repeticiones %s y no guarda nada',
      async (_caso, series) => {
        const escenario = crearEscenario();

        await esperarError(
          configurarSeries(escenario, { semana: 1, series }),
          'VALIDACION',
          MENSAJE_REPETICIONES_INVALIDAS,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
        expect(seriesDe(escenario.rutina, 1)).toEqual([
          { numero: 1, repeticiones: 12 },
        ]);
      },
    );

    it.each([
      ['sin lista', undefined],
      ['con algo que no es una lista', { repeticiones: 10 }],
      ['con una serie que no es un objeto', [10]],
      ['con una serie nula', [null]],
    ])(
      'US-07: rechaza un cuerpo %s y no guarda nada',
      async (_caso, series) => {
        const escenario = crearEscenario();

        await esperarError(
          configurarSeries(escenario, { series }),
          'VALIDACION',
          ERROR_VALIDACION_POR_DEFECTO,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it('US-07: responde 404 si el ejercicio no es de la rutina', async () => {
      const escenario = crearEscenario();

      await esperarError(
        configurarSeries(escenario, { ejercicioId: 99 }),
        'NO_ENCONTRADO',
        MENSAJE_EJERCICIO_NO_ENCONTRADO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });
  });

  describe('ConfigurarRirUseCase', () => {
    it('US-07: fija el RIR de la semana y guarda', async () => {
      const escenario = crearEscenario();

      await configurarRir(escenario, { rir: 0 });

      const [guardada] = escenario.repositorio.guardadas;
      expect(guardada.rirDeSemana(2)).toBe(0);
      expect(guardada.rirDeSemana(1)).toBe(2);
    });

    it('US-07: null borra el RIR', async () => {
      const escenario = crearEscenario();

      await configurarRir(escenario, { semana: 1, rir: null });

      expect(escenario.repositorio.guardadas[0].rirDeSemana(1)).toBeNull();
    });

    it('US-07: repetir el mismo envío deja el mismo estado', async () => {
      const escenario = crearEscenario();

      await configurarRir(escenario, { rir: 3 });
      await configurarRir(escenario, { rir: 3 });

      expect(escenario.rutina.rirDeSemana(2)).toBe(3);
      expect(escenario.rutina.semanas.map(({ numero }) => numero)).toEqual([
        1, 2,
      ]);
    });

    it.each([
      ['negativo', -1],
      ['decimal', 1.5],
      ['como texto', '2'],
      ['ausente', undefined],
    ])('US-07: rechaza un RIR %s y no guarda nada', async (_caso, rir) => {
      const escenario = crearEscenario();

      await esperarError(
        configurarRir(escenario, { semana: 1, rir }),
        'VALIDACION',
        MENSAJE_RIR_INVALIDO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
      expect(escenario.rutina.rirDeSemana(1)).toBe(2);
    });
  });
});
