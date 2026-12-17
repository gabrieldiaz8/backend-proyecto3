import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import type { EjercicioBancoPort } from '../../domain/ejercicio-banco.port';
import {
  EjercicioRutina,
  type DatosReconstituirEjercicio,
} from '../../domain/ejercicio-rutina';
import { Rutina } from '../../domain/rutina';
import type { DatosReconstituirRutina } from '../../domain/rutina';
import type {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { ConsultarMiRutinaUseCase } from './consultar-mi-rutina.use-case';

const ALUMNO_ID = 20;
const HOY = '2026-06-15';

function publicada(
  id: number,
  fechaInicio: string,
  cambios: Partial<
    Pick<
      DatosReconstituirRutina,
      'dias' | 'semanas' | 'duracionSemanas' | 'descripcion'
    >
  > = {},
): RutinaGuardada {
  const rutina = Rutina.reconstituir({
    id,
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 1,
    estadoPublicacion: 'PUBLICADA',
    ...cambios,
  });

  return Object.assign(rutina, { id });
}

function ejercicio(
  id: number,
  ejercicioBancoId: number,
  orden: number,
  cambios: Partial<
    Pick<
      DatosReconstituirEjercicio,
      'eliminado' | 'descansoSegundos' | 'indicaciones' | 'series'
    >
  > = {},
) {
  return EjercicioRutina.reconstituir({
    id,
    ejercicioBancoId,
    orden,
    eliminado: false,
    descansoSegundos: null,
    indicaciones: null,
    ...cambios,
  });
}

function dia(
  id: number,
  orden: number,
  ejercicios: EjercicioRutina[],
  eliminado = false,
) {
  return DiaEntrenamiento.reconstituir({
    id,
    nombre: 'Entrenamiento ' + id,
    orden,
    ejercicios,
    eliminado,
  });
}

const SENTADILLA = { id: 8, nombre: 'Sentadilla', grupoMuscular: 'Piernas' };
const REMO = { id: 9, nombre: 'Remo', grupoMuscular: 'Espalda' };

function preparar(hoy = HOY, rutinas: RutinaGuardada[] = []) {
  const repositorio: jest.Mocked<RutinaRepository> = {
    guardar: jest.fn(),
    guardarVarias: jest.fn(),
    eliminarBorrador: jest.fn(),
    buscarPorId: jest.fn(),
    buscarPorAlumno: jest.fn(),
    buscarPublicadasPorAlumno: jest.fn(),
  };
  repositorio.buscarPublicadasPorAlumno.mockResolvedValue(rutinas);
  const banco: jest.Mocked<EjercicioBancoPort> = {
    existe: jest.fn(),
    buscarResumenes: jest.fn().mockResolvedValue([]),
  };
  const reloj = new RelojFijo(hoy);
  const leerHoy = jest.spyOn(reloj, 'hoy');

  return {
    caso: new ConsultarMiRutinaUseCase(repositorio, reloj, banco),
    repositorio,
    leerHoy,
    banco,
  };
}

describe('ConsultarMiRutinaUseCase', () => {
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rechaza el alumno inválido %s antes de leer el reloj o consultar',
    async (id) => {
      const { caso, repositorio, leerHoy, banco } = preparar();

      await expect(caso.ejecutar(id)).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: ERROR_VALIDACION_POR_DEFECTO,
      });
      expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([]);
      expect(leerHoy).not.toHaveBeenCalled();
      expect(banco.buscarResumenes.mock.calls).toEqual([]);
    },
  );

  it('devuelve rutina null si el alumno no tiene rutinas publicadas', async () => {
    const { caso, repositorio, banco } = preparar();

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toEqual({ rutina: null });
    expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([
      [ALUMNO_ID],
    ]);
    expect(banco.buscarResumenes.mock.calls).toEqual([]);
  });

  it.each([
    ['2026-06-09', false],
    ['2026-06-10', true],
    ['2026-06-13', true],
    ['2026-06-16', true],
    ['2026-06-17', false],
  ])('evalúa la vigencia real el %s', async (hoy, vigente) => {
    const rutina = publicada(1, '2026-06-10');
    const { caso } = preparar(hoy, [rutina]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toMatchObject({
      rutina: vigente
        ? {
            id: rutina.id,
            fechaInicio: '2026-06-10',
            fechaFin: '2026-06-16',
            semanaActual: 1,
          }
        : null,
    });
  });

  it('selecciona la vigente entre publicadas sin mutarlas, con una consulta y una lectura del reloj', async () => {
    const vigente = publicada(2, '2026-06-12');
    const rutinas = [
      publicada(3, '2026-06-21'),
      publicada(1, '2026-06-01'),
      vigente,
    ];
    rutinas.forEach((rutina) => Object.freeze(rutina));
    Object.freeze(rutinas);
    const { caso, repositorio, leerHoy } = preparar(HOY, rutinas);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toMatchObject({
      rutina: { id: vigente.id, semanaActual: 1 },
    });
    expect(leerHoy).toHaveBeenCalledTimes(1);
    expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([
      [ALUMNO_ID],
    ]);
    expect(repositorio.buscarPorId.mock.calls).toEqual([]);
    expect(repositorio.buscarPorAlumno.mock.calls).toEqual([]);
    expect(repositorio.guardar.mock.calls).toEqual([]);
  });

  it('selecciona la siguiente rutina en su fecha de inicio', async () => {
    const anterior = publicada(1, '2026-06-01');
    const siguiente = publicada(2, '2026-06-08');
    const { caso } = preparar('2026-06-08', [anterior, siguiente]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toMatchObject({
      rutina: { id: siguiente.id, fechaInicio: '2026-06-08', semanaActual: 1 },
    });
  });

  it('devuelve null durante el intervalo entre dos rutinas', async () => {
    const { caso } = preparar('2026-06-08', [
      publicada(1, '2026-06-01'),
      publicada(2, '2026-06-09'),
    ]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toEqual({ rutina: null });
  });

  it('propaga el error original del repositorio', async () => {
    const { caso, repositorio } = preparar();
    const error = new Error('Falló la lectura de rutinas.');
    repositorio.buscarPublicadasPorAlumno.mockRejectedValue(error);

    await expect(caso.ejecutar(ALUMNO_ID)).rejects.toBe(error);
  });

  it('proyecta la semana vigente con orden activo, Banco agrupado y una sola fecha de consulta', async () => {
    const rutina = publicada(1, '2026-06-08', {
      descripcion: 'Trabajo semanal',
      duracionSemanas: 2,
      dias: [
        dia(5, 2, [ejercicio(35, 8, 1)]),
        dia(4, 1, [
          ejercicio(33, 9, 2),
          ejercicio(31, 8, 1, {
            descansoSegundos: 90,
            indicaciones: 'Controlar la bajada',
            series: [
              { id: 1, semana: 1, numero: 1, repeticiones: 12 },
              { id: 3, semana: 2, numero: 2, repeticiones: 8 },
              { id: 2, semana: 2, numero: 1, repeticiones: 10 },
            ],
          }),
          ejercicio(34, 99, 3, { eliminado: true }),
        ]),
        dia(6, 3, [ejercicio(36, 100, 1)], true),
      ],
      semanas: [
        { id: 1, numero: 1, rir: 3 },
        { id: 2, numero: 2, rir: 0 },
      ],
    });
    const { caso, banco, leerHoy } = preparar(HOY, [rutina]);
    leerHoy.mockReturnValueOnce(HOY).mockReturnValue('2026-06-22');
    banco.buscarResumenes.mockResolvedValue([REMO, SENTADILLA]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toEqual({
      rutina: {
        id: 1,
        nombre: 'Rutina',
        descripcion: 'Trabajo semanal',
        fechaInicio: '2026-06-08',
        fechaFin: '2026-06-21',
        duracionSemanas: 2,
        semanaActual: 2,
        rir: 0,
        dias: [
          {
            id: 4,
            nombre: 'Entrenamiento 4',
            orden: 1,
            ejercicios: [
              {
                ejercicioRutinaId: 31,
                ejercicio: SENTADILLA,
                orden: 1,
                descansoSegundos: 90,
                indicaciones: 'Controlar la bajada',
                series: [
                  { numero: 1, repeticiones: 10 },
                  { numero: 2, repeticiones: 8 },
                ],
              },
              {
                ejercicioRutinaId: 33,
                ejercicio: REMO,
                orden: 2,
                descansoSegundos: null,
                indicaciones: null,
                series: [],
              },
            ],
          },
          {
            id: 5,
            nombre: 'Entrenamiento 5',
            orden: 2,
            ejercicios: [
              {
                ejercicioRutinaId: 35,
                ejercicio: SENTADILLA,
                orden: 1,
                descansoSegundos: null,
                indicaciones: null,
                series: [],
              },
            ],
          },
        ],
      },
    });
    expect(banco.buscarResumenes.mock.calls).toEqual([[[8, 9]]]);
    expect(leerHoy).toHaveBeenCalledTimes(1);
  });

  it.each([
    { caso: 'solo series', tieneSeries: true, rir: null },
    { caso: 'solo RIR', tieneSeries: false, rir: 2 },
    { caso: 'sin configuración', tieneSeries: false, rir: null },
  ])(
    'conserva el ejercicio en la semana $caso',
    async ({ tieneSeries, rir }) => {
      const series = tieneSeries ? [{ numero: 1, repeticiones: 8 }] : [];
      const rutina = publicada(1, '2026-06-08', {
        duracionSemanas: 2,
        dias: [
          dia(4, 1, [
            ejercicio(31, 8, 1, {
              series: [
                { id: 1, semana: 1, numero: 1, repeticiones: 12 },
                ...series.map((serie) => ({ ...serie, id: 2, semana: 2 })),
              ],
            }),
          ]),
        ],
        semanas: rir === null ? [] : [{ id: 1, numero: 2, rir }],
      });
      const { caso, banco } = preparar('2026-06-21', [rutina]);
      banco.buscarResumenes.mockResolvedValue([SENTADILLA]);

      await expect(caso.ejecutar(ALUMNO_ID)).resolves.toMatchObject({
        rutina: {
          semanaActual: 2,
          rir,
          dias: [{ id: 4, ejercicios: [{ ejercicioRutinaId: 31, series }] }],
        },
      });
    },
  );

  it('conserva el día sin ejercicios activos y omite la consulta a Banco', async () => {
    const rutina = publicada(1, '2026-06-10', {
      dias: [dia(4, 1, [ejercicio(31, 8, 1, { eliminado: true })])],
    });
    const { caso, banco } = preparar(HOY, [rutina]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toMatchObject({
      rutina: { dias: [{ id: 4, ejercicios: [] }] },
    });
    expect(banco.buscarResumenes.mock.calls).toEqual([]);
  });

  it('señala la inconsistencia si el ejercicio activo no existe en Banco', async () => {
    const rutina = publicada(1, '2026-06-10', {
      dias: [dia(4, 1, [ejercicio(31, 8, 1)])],
    });
    const { caso, banco } = preparar(HOY, [rutina]);

    await expect(caso.ejecutar(ALUMNO_ID)).rejects.toThrow(
      'Falta en el banco el ejercicio 8.',
    );
    expect(banco.buscarResumenes.mock.calls).toEqual([[[8]]]);
  });

  it('excluye un borrador aunque el repositorio lo incluya por error', async () => {
    const borrador = Object.assign(
      Rutina.crearBorrador({
        alumnoId: ALUMNO_ID,
        nombre: 'Borrador',
        duracionSemanas: 1,
      }),
      { id: 2 },
    );
    const { caso, banco } = preparar(HOY, [borrador]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toEqual({ rutina: null });
    expect(banco.buscarResumenes.mock.calls).toEqual([]);
  });
});
