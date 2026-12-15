import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import {
  EjercicioBancoPort,
  EjercicioBancoResumen,
} from '../../domain/ejercicio-banco.port';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import { MENSAJE_RUTINA_NO_ENCONTRADA } from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { ObtenerRutinaUseCase } from './obtener-rutina.use-case';

const HOY = '2026-11-25';
const RUTINA_ID = 12;
const ALUMNO_ID = 3;
const ENTRENADOR_ID = 7;

const BANCO: EjercicioBancoResumen[] = [
  { id: 8, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
  { id: 9, nombre: 'Press banca', grupoMuscular: 'Pecho' },
  { id: 10, nombre: 'Remo', grupoMuscular: 'Espalda' },
];

const ejercicio = (
  id: number,
  ejercicioBancoId: number,
  orden: number,
  eliminado = false,
) =>
  EjercicioRutina.reconstituir({
    id,
    ejercicioBancoId,
    orden,
    descansoSegundos: id === 31 ? 90 : null,
    indicaciones: null,
    eliminado,
  });

// Los elementos van desordenados a propósito. El día 7 y el ejercicio 33
// están eliminados. El 8 del banco se repite en dos días.
const crearRutina = (fechaInicio: string | null): RutinaGuardada =>
  Rutina.reconstituir({
    id: RUTINA_ID,
    alumnoId: ALUMNO_ID,
    nombre: 'Hipertrofia 1',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: fechaInicio !== null,
    duracionSemanas: 4,
    estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
    dias: [
      DiaEntrenamiento.reconstituir({
        id: 6,
        nombre: 'Día Torso',
        orden: 2,
        eliminado: false,
        ejercicios: [ejercicio(35, 9, 2), ejercicio(34, 8, 1)],
      }),
      DiaEntrenamiento.reconstituir({
        id: 7,
        nombre: 'Día Quitado',
        orden: 2,
        eliminado: true,
        ejercicios: [ejercicio(36, 10, 1, true)],
      }),
      DiaEntrenamiento.reconstituir({
        id: 5,
        nombre: 'Día Pierna',
        orden: 1,
        eliminado: false,
        ejercicios: [ejercicio(33, 10, 1, true), ejercicio(31, 8, 1)],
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

class EjercicioBancoFalso extends EjercicioBancoPort {
  consultas: number[][] = [];

  constructor(private readonly ejercicios = BANCO) {
    super();
  }

  existe(): Promise<boolean> {
    return Promise.resolve(true);
  }

  buscarResumenes(ids: number[]): Promise<EjercicioBancoResumen[]> {
    this.consultas.push(ids);
    return Promise.resolve(
      this.ejercicios.filter(({ id }) => ids.includes(id)),
    );
  }
}

class RutinaRepositoryFalso extends RutinaRepository {
  guardadas = 0;

  constructor(private readonly rutina: RutinaGuardada) {
    super();
  }

  buscarPorId(id: number): Promise<RutinaGuardada | null> {
    return Promise.resolve(id === this.rutina.id ? this.rutina : null);
  }

  guardar(): Promise<RutinaGuardada> {
    this.guardadas++;
    return Promise.resolve(this.rutina);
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

const crearEscenario = (
  rutina: RutinaGuardada = crearRutina('2026-12-01'),
  banco = new EjercicioBancoFalso(),
) => {
  const repositorio = new RutinaRepositoryFalso(rutina);
  const useCase = new ObtenerRutinaUseCase(
    new AlumnoEntrenadorFalso(),
    repositorio,
    banco,
    new RelojFijo(HOY),
  );

  return { useCase, repositorio, banco };
};

const base = { entrenadorId: ENTRENADOR_ID, rutinaId: RUTINA_ID };

describe('ObtenerRutinaUseCase (US-06, CU-06)', () => {
  it('devuelve la rutina completa con la forma del ejemplo 5.6', async () => {
    const { useCase, repositorio } = crearEscenario();

    await expect(useCase.ejecutar(base)).resolves.toEqual({
      id: RUTINA_ID,
      alumno_id: ALUMNO_ID,
      nombre: 'Hipertrofia 1',
      descripcion: null,
      situacion: 'FUTURA',
      duracion_semanas: 4,
      fecha_inicio: '2026-12-01',
      fecha_fin: '2026-12-28',
      fecha_inicio_fijada: true,
      semanas: [],
      dias: [
        {
          id: 5,
          nombre: 'Día Pierna',
          orden: 1,
          ejercicios: [
            {
              ejercicio_rutina_id: 31,
              ejercicio: {
                id: 8,
                nombre: 'Sentadilla',
                grupo_muscular: 'Piernas',
              },
              orden: 1,
              descanso_segundos: 90,
              indicaciones: null,
              semanas: [],
            },
          ],
        },
        {
          id: 6,
          nombre: 'Día Torso',
          orden: 2,
          ejercicios: [
            {
              ejercicio_rutina_id: 34,
              ejercicio: {
                id: 8,
                nombre: 'Sentadilla',
                grupo_muscular: 'Piernas',
              },
              orden: 1,
              descanso_segundos: null,
              indicaciones: null,
              semanas: [],
            },
            {
              ejercicio_rutina_id: 35,
              ejercicio: {
                id: 9,
                nombre: 'Press banca',
                grupo_muscular: 'Pecho',
              },
              orden: 2,
              descanso_segundos: null,
              indicaciones: null,
              semanas: [],
            },
          ],
        },
      ],
    });
    expect(repositorio.guardadas).toBe(0);
  });

  it('US-07: incluye solo las semanas con RIR y, por ejercicio, las semanas con series', async () => {
    const rutina = Rutina.reconstituir({
      id: RUTINA_ID,
      alumnoId: ALUMNO_ID,
      nombre: 'Hipertrofia 1',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
      // La semana 2 tuvo RIR y se borró: no tiene configuración.
      semanas: [
        { id: 53, numero: 3, rir: 0 },
        { id: 52, numero: 2, rir: null },
        { id: 51, numero: 1, rir: 2 },
      ],
      dias: [
        DiaEntrenamiento.reconstituir({
          id: 5,
          nombre: 'Día Pierna',
          orden: 1,
          eliminado: false,
          ejercicios: [
            EjercicioRutina.reconstituir({
              id: 31,
              ejercicioBancoId: 8,
              orden: 1,
              descansoSegundos: null,
              indicaciones: null,
              eliminado: false,
              series: [
                { id: 73, semana: 3, numero: 1, repeticiones: 6 },
                { id: 72, semana: 1, numero: 2, repeticiones: 10 },
                { id: 71, semana: 1, numero: 1, repeticiones: 12 },
              ],
            }),
            ejercicio(34, 9, 2),
          ],
        }),
      ],
    }) as RutinaGuardada;
    const { useCase } = crearEscenario(rutina);

    const respuesta = await useCase.ejecutar(base);

    expect(respuesta.semanas).toEqual([
      { numero: 1, rir: 2 },
      { numero: 3, rir: 0 },
    ]);
    const [conSeries, sinSeries] = respuesta.dias[0].ejercicios;
    expect(conSeries.semanas).toEqual([
      {
        numero: 1,
        series: [
          { numero: 1, repeticiones: 12 },
          { numero: 2, repeticiones: 10 },
        ],
      },
      { numero: 3, series: [{ numero: 1, repeticiones: 6 }] },
    ]);
    expect(sinSeries.semanas).toEqual([]);
  });

  it('pide los datos del banco en una sola consulta, sin repetidos ni eliminados', async () => {
    const { useCase, banco } = crearEscenario();

    await useCase.ejecutar(base);

    expect(banco.consultas).toHaveLength(1);
    expect([...banco.consultas[0]].sort()).toEqual([8, 9]);
  });

  it('la situación y la fecha de fin salen de "hoy"', async () => {
    const { useCase } = crearEscenario(crearRutina('2026-11-02'));

    await expect(useCase.ejecutar(base)).resolves.toMatchObject({
      situacion: 'VIGENTE',
      fecha_inicio: '2026-11-02',
      fecha_fin: '2026-11-29',
    });
  });

  it('en un borrador las fechas son null', async () => {
    const { useCase } = crearEscenario(crearRutina(null));

    await expect(useCase.ejecutar(base)).resolves.toMatchObject({
      situacion: 'BORRADOR',
      fecha_inicio: null,
      fecha_fin: null,
      fecha_inicio_fijada: false,
    });
  });

  it('sin ejercicios no consulta el banco', async () => {
    const vacia = Rutina.reconstituir({
      id: RUTINA_ID,
      alumnoId: ALUMNO_ID,
      nombre: 'Vacía',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
    }) as RutinaGuardada;
    const { useCase, banco } = crearEscenario(vacia);

    await expect(useCase.ejecutar(base)).resolves.toMatchObject({ dias: [] });
    expect(banco.consultas).toHaveLength(0);
  });

  it('con un alumno ajeno da 403', async () => {
    const { useCase } = crearEscenario();

    await expect(
      useCase.ejecutar({ ...base, entrenadorId: 8 }),
    ).rejects.toMatchObject({
      tipo: 'SIN_PERMISO',
      message: ERROR_SIN_ACCESO_AL_ALUMNO,
    });
  });

  it('con una rutina inexistente da 404', async () => {
    const { useCase } = crearEscenario();

    await expect(
      useCase.ejecutar({ ...base, rutinaId: 99 }),
    ).rejects.toMatchObject({
      tipo: 'NO_ENCONTRADO',
      message: MENSAJE_RUTINA_NO_ENCONTRADA,
    });
  });

  it('si falta un ejercicio en el banco falla como error interno', async () => {
    const { useCase } = crearEscenario(
      crearRutina('2026-12-01'),
      new EjercicioBancoFalso([BANCO[0]]),
    );

    const error = await useCase.ejecutar(base).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(DomainError);
  });
});
