import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import {
  MENSAJE_SEMANA_INVALIDA,
  MENSAJE_SIN_SEMANA_SIGUIENTE,
} from '../../domain/errors/configuracion-semanal.errors';
import {
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_NO_ENCONTRADA,
} from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { CopiarSemanaUseCase } from './copiar-semana.use-case';

const HOY = '2026-12-12';
const RUTINA_ID = 12;
const ALUMNO_ID = 3;
const ENTRENADOR_ID = 7;
const OTRO_ENTRENADOR_ID = 8;

// Con HOY = 2026-12-12: la que empezó el 2026-12-07 es vigente, la del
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
            series: [
              { id: 71, semana: 1, numero: 1, repeticiones: 12 },
              { id: 72, semana: 1, numero: 2, repeticiones: 10 },
            ],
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

  return {
    rutina,
    repositorio,
    copiar: new CopiarSemanaUseCase(
      new AlumnoEntrenadorFalso(),
      repositorio,
      new RelojFijo(HOY),
    ),
  };
};

type Escenario = ReturnType<typeof crearEscenario>;

const copiarSemana = (e: Escenario, extra: object = {}) =>
  e.copiar.ejecutar({
    entrenadorId: ENTRENADOR_ID,
    rutinaId: RUTINA_ID,
    semana: 1,
    ...extra,
  });

const repeticionesDe = (rutina: Rutina, semana: number) =>
  rutina.dias[0].ejercicios[0]
    .seriesDeSemana(semana)
    .map(({ repeticiones }) => repeticiones);

const esperarError = async (
  promesa: Promise<unknown>,
  tipo: string,
  mensaje: string,
) => {
  await expect(promesa).rejects.toMatchObject({ tipo, message: mensaje });
};

describe('CopiarSemanaUseCase (US-08)', () => {
  it('US-08: copia la semana a la siguiente y guarda la rutina una sola vez', async () => {
    const escenario = crearEscenario();

    await copiarSemana(escenario);

    expect(escenario.repositorio.guardadas).toHaveLength(1);
    const guardada = escenario.repositorio.guardadas[0];
    expect(repeticionesDe(guardada, 2)).toEqual([12, 10]);
    expect(guardada.rirDeSemana(2)).toBe(2);
    expect(repeticionesDe(guardada, 1)).toEqual([12, 10]);
    expect(guardada.rirDeSemana(1)).toBe(2);
  });

  it('US-08: repetir la copia deja el mismo estado', async () => {
    const escenario = crearEscenario();

    await copiarSemana(escenario);
    await copiarSemana(escenario);

    expect(escenario.repositorio.guardadas).toHaveLength(2);
    const guardada = escenario.repositorio.guardadas[1];
    expect(repeticionesDe(guardada, 2)).toEqual([12, 10]);
    expect(guardada.rirDeSemana(2)).toBe(2);
  });

  it.each([
    ['un borrador', null],
    ['una rutina futura', '2026-12-21'],
    ['una rutina vigente', '2026-12-07'],
  ])('US-08: funciona sobre %s', async (_caso, fechaInicio) => {
    const escenario = crearEscenario(crearRutina(fechaInicio));

    await copiarSemana(escenario);

    expect(escenario.repositorio.guardadas).toHaveLength(1);
    expect(repeticionesDe(escenario.rutina, 2)).toEqual([12, 10]);
  });

  it('US-08: responde 404 y no guarda si la rutina no existe', async () => {
    const escenario = crearEscenario();

    await esperarError(
      copiarSemana(escenario, { rutinaId: 99 }),
      'NO_ENCONTRADO',
      MENSAJE_RUTINA_NO_ENCONTRADA,
    );
    expect(escenario.repositorio.guardadas).toHaveLength(0);
  });

  it('US-08: responde 403, no copia y no guarda si el alumno no es del entrenador', async () => {
    const escenario = crearEscenario();

    await esperarError(
      copiarSemana(escenario, { entrenadorId: OTRO_ENTRENADOR_ID }),
      'SIN_PERMISO',
      ERROR_SIN_ACCESO_AL_ALUMNO,
    );
    expect(escenario.repositorio.guardadas).toHaveLength(0);
    expect(repeticionesDe(escenario.rutina, 2)).toEqual([]);
    expect(escenario.rutina.rirDeSemana(2)).toBeNull();
  });

  it.each([
    [
      'una rutina finalizada (RN-08)',
      { fechaInicio: '2026-01-05', semana: 1 },
      MENSAJE_RUTINA_FINALIZADA,
    ],
    [
      'la última semana',
      { fechaInicio: null, semana: 4 },
      MENSAJE_SIN_SEMANA_SIGUIENTE,
    ],
    [
      'una semana fuera de la duración',
      { fechaInicio: null, semana: 5 },
      MENSAJE_SEMANA_INVALIDA,
    ],
  ])(
    'US-08: rechaza %s con 422 y no guarda nada',
    async (_caso, { fechaInicio, semana }, mensaje) => {
      const escenario = crearEscenario(crearRutina(fechaInicio));

      await esperarError(
        copiarSemana(escenario, { semana }),
        'VALIDACION',
        mensaje,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    },
  );
});
