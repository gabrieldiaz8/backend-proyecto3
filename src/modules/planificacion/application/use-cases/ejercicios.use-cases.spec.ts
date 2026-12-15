import {
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
} from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import {
  EjercicioBancoPort,
  EjercicioBancoResumen,
} from '../../domain/ejercicio-banco.port';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import {
  MENSAJE_DESCANSO_INVALIDO,
  MENSAJE_DIA_NO_ENCONTRADO,
  MENSAJE_EJERCICIO_NO_ENCONTRADO,
  MENSAJE_EJERCICIO_REPETIDO,
} from '../../domain/errors/estructura.errors';
import {
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_NO_ENCONTRADA,
} from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { AgregarEjercicioUseCase } from './agregar-ejercicio.use-case';
import { ModificarEjercicioUseCase } from './modificar-ejercicio.use-case';
import { QuitarEjercicioUseCase } from './quitar-ejercicio.use-case';

const HOY = '2026-12-10';
const RUTINA_ID = 12;
const ALUMNO_ID = 3;
const ENTRENADOR_ID = 7;
const OTRO_ENTRENADOR_ID = 8;
const ID_NUEVO = 500;
const EJERCICIOS_DEL_BANCO = [111, 112, 113];

// El ejercicio del banco es siempre id + 100.
const crearEjercicio = (id: number, orden: number) =>
  EjercicioRutina.reconstituir({
    id,
    ejercicioBancoId: id + 100,
    orden,
    descansoSegundos: 90,
    indicaciones: 'Bajar lento',
    eliminado: false,
  });

// Con HOY = 2026-12-10: la que empezó el 2026-12-07 es vigente y la del
// 2026-01-05 (4 semanas) está finalizada.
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
    dias: [
      DiaEntrenamiento.reconstituir({
        id: 1,
        nombre: 'Día A',
        orden: 1,
        eliminado: false,
        ejercicios: [crearEjercicio(11, 1), crearEjercicio(12, 2)],
      }),
      DiaEntrenamiento.reconstituir({
        id: 2,
        nombre: 'Día B',
        orden: 2,
        eliminado: false,
        ejercicios: [],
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
  consultados: number[] = [];

  existe(ejercicioBancoId: number): Promise<boolean> {
    this.consultados.push(ejercicioBancoId);
    return Promise.resolve(EJERCICIOS_DEL_BANCO.includes(ejercicioBancoId));
  }

  buscarResumenes(): Promise<EjercicioBancoResumen[]> {
    return Promise.resolve([]);
  }
}

// Guarda en memoria y, como la base, les da id a los ejercicios nuevos.
class RutinaRepositoryFalso extends RutinaRepository {
  guardadas: RutinaGuardada[] = [];

  constructor(private readonly rutina: RutinaGuardada) {
    super();
  }

  buscarPorId(id: number): Promise<RutinaGuardada | null> {
    return Promise.resolve(id === this.rutina.id ? this.rutina : null);
  }

  guardar(rutina: Rutina): Promise<RutinaGuardada> {
    const guardada = Rutina.reconstituir({
      id: RUTINA_ID,
      alumnoId: rutina.alumnoId,
      nombre: rutina.nombre.valor,
      descripcion: null,
      fechaInicio: rutina.fechaInicio,
      fechaInicioFijada: rutina.fechaInicioFijada,
      duracionSemanas: rutina.duracionSemanas.valor,
      estadoPublicacion: rutina.estadoPublicacion,
      dias: rutina.todosLosDias.map((dia) =>
        DiaEntrenamiento.reconstituir({
          id: dia.id!,
          nombre: dia.nombre.valor,
          orden: dia.orden,
          eliminado: dia.eliminado,
          ejercicios: dia.todosLosEjercicios.map((ejercicio) =>
            EjercicioRutina.reconstituir({
              id: ejercicio.id ?? ID_NUEVO,
              ejercicioBancoId: ejercicio.ejercicioBancoId,
              orden: ejercicio.orden,
              descansoSegundos: ejercicio.descansoSegundos?.valor ?? null,
              indicaciones: ejercicio.indicaciones?.valor ?? null,
              eliminado: ejercicio.eliminado,
            }),
          ),
        }),
      ),
    }) as RutinaGuardada;
    this.guardadas.push(guardada);
    return Promise.resolve(guardada);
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
  const banco = new EjercicioBancoFalso();
  const alumnoEntrenador = new AlumnoEntrenadorFalso();
  const reloj = new RelojFijo(HOY);

  return {
    repositorio,
    banco,
    agregar: new AgregarEjercicioUseCase(
      alumnoEntrenador,
      repositorio,
      banco,
      reloj,
    ),
    modificar: new ModificarEjercicioUseCase(
      alumnoEntrenador,
      repositorio,
      reloj,
    ),
    quitar: new QuitarEjercicioUseCase(alumnoEntrenador, repositorio, reloj),
  };
};

type Escenario = ReturnType<typeof crearEscenario>;

// [id, ejercicio del banco, orden] de los ejercicios activos de un día.
const ejerciciosDelDia = (rutina: Rutina, diaId: number) =>
  rutina.dias
    .find((dia) => dia.id === diaId)!
    .ejercicios.map((e) => [e.id, e.ejercicioBancoId, e.orden]);

const ejercicioGuardado = (escenario: Escenario, id: number) =>
  escenario.repositorio.guardadas[0].dias
    .flatMap((dia) => dia.ejercicios)
    .find((e) => e.id === id)!;

const base = { entrenadorId: ENTRENADOR_ID, rutinaId: RUTINA_ID };

const esperarError = async (
  promesa: Promise<unknown>,
  tipo: string,
  mensaje: string,
) => {
  await expect(promesa).rejects.toMatchObject({ tipo, message: mensaje });
};

describe('Casos de uso de ejercicios de la rutina (US-06)', () => {
  describe('comunes a las tres operaciones', () => {
    const operaciones = [
      [
        'agregar',
        (e: Escenario, extra: object) =>
          e.agregar.ejecutar({
            ...base,
            diaId: 2,
            ejercicioBancoId: 113,
            ...extra,
          }),
      ],
      [
        'modificar',
        (e: Escenario, extra: object) =>
          e.modificar.ejecutar({
            ...base,
            ejercicioId: 11,
            orden: 2,
            ...extra,
          }),
      ],
      [
        'quitar',
        (e: Escenario, extra: object) =>
          e.quitar.ejecutar({ ...base, ejercicioId: 11, ...extra }),
      ],
    ] as const;

    it.each(operaciones)(
      '%s: con un alumno ajeno da 403 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario();

        await esperarError(
          operar(escenario, { entrenadorId: OTRO_ENTRENADOR_ID }),
          'SIN_PERMISO',
          ERROR_SIN_ACCESO_AL_ALUMNO,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      '%s: con una rutina inexistente da 404 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario();

        await esperarError(
          operar(escenario, { rutinaId: 99 }),
          'NO_ENCONTRADO',
          MENSAJE_RUTINA_NO_ENCONTRADA,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      '%s: sobre una rutina finalizada da 422 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario(crearRutina('2026-01-05'));

        await esperarError(
          operar(escenario, {}),
          'VALIDACION',
          MENSAJE_RUTINA_FINALIZADA,
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      '%s: funciona sobre una rutina vigente y guarda una vez',
      async (_nombre, operar) => {
        const escenario = crearEscenario(crearRutina('2026-12-07'));

        await operar(escenario, {});

        expect(escenario.repositorio.guardadas).toHaveLength(1);
      },
    );
  });

  describe('agregar un ejercicio', () => {
    it('lo agrega al final del día con descanso e indicaciones y devuelve su id', async () => {
      const escenario = crearEscenario();

      const salida = await escenario.agregar.ejecutar({
        ...base,
        diaId: 1,
        ejercicioBancoId: 113,
        descansoSegundos: 60,
        indicaciones: 'Controlar la bajada',
      });

      expect(salida).toEqual({ ejercicio_rutina_id: ID_NUEVO });
      expect(escenario.banco.consultados).toEqual([113]);
      const guardada = escenario.repositorio.guardadas[0];
      expect(ejerciciosDelDia(guardada, 1)).toEqual([
        [11, 111, 1],
        [12, 112, 2],
        [ID_NUEVO, 113, 3],
      ]);
      const nuevo = ejercicioGuardado(escenario, ID_NUEVO);
      expect(nuevo.descansoSegundos?.valor).toBe(60);
      expect(nuevo.indicaciones?.valor).toBe('Controlar la bajada');
    });

    it('con un orden lo inserta en esa posición y desplaza los demás', async () => {
      const escenario = crearEscenario();

      await escenario.agregar.ejecutar({
        ...base,
        diaId: 1,
        ejercicioBancoId: 113,
        orden: 1,
      });

      expect(ejerciciosDelDia(escenario.repositorio.guardadas[0], 1)).toEqual([
        [ID_NUEVO, 113, 1],
        [11, 111, 2],
        [12, 112, 3],
      ]);
    });

    it('un ejercicio que no está en el banco da 404 y no guarda', async () => {
      const escenario = crearEscenario();

      await esperarError(
        escenario.agregar.ejecutar({
          ...base,
          diaId: 1,
          ejercicioBancoId: 999,
        }),
        'NO_ENCONTRADO',
        ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });

    it.each([['abc'], [1.5], [0], [-1], [null], [undefined]])(
      'un ejercicio_id %p da 404 sin consultar el banco',
      async (ejercicioBancoId) => {
        const escenario = crearEscenario();

        await esperarError(
          escenario.agregar.ejecutar({ ...base, diaId: 1, ejercicioBancoId }),
          'NO_ENCONTRADO',
          ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
        );
        expect(escenario.banco.consultados).toHaveLength(0);
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it('un ejercicio que ya está en el día da 422 y no guarda', async () => {
      const escenario = crearEscenario();

      await esperarError(
        escenario.agregar.ejecutar({
          ...base,
          diaId: 1,
          ejercicioBancoId: 111,
        }),
        'VALIDACION',
        MENSAJE_EJERCICIO_REPETIDO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });

    it('en un día inexistente da 404 y no guarda', async () => {
      const escenario = crearEscenario();

      await esperarError(
        escenario.agregar.ejecutar({
          ...base,
          diaId: 99,
          ejercicioBancoId: 113,
        }),
        'NO_ENCONTRADO',
        MENSAJE_DIA_NO_ENCONTRADO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });

    it('con un descanso inválido da 422 y no guarda', async () => {
      const escenario = crearEscenario();

      await esperarError(
        escenario.agregar.ejecutar({
          ...base,
          diaId: 1,
          ejercicioBancoId: 113,
          descansoSegundos: 3601,
        }),
        'VALIDACION',
        MENSAJE_DESCANSO_INVALIDO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });
  });

  describe('modificar un ejercicio', () => {
    it('lo mueve y reordena los demás del día', async () => {
      const escenario = crearEscenario();

      await escenario.modificar.ejecutar({
        ...base,
        ejercicioId: 12,
        orden: 1,
      });

      expect(ejerciciosDelDia(escenario.repositorio.guardadas[0], 1)).toEqual([
        [12, 112, 1],
        [11, 111, 2],
      ]);
    });

    it('null borra el descanso y un campo ausente no cambia', async () => {
      const escenario = crearEscenario();

      await escenario.modificar.ejecutar({
        ...base,
        ejercicioId: 11,
        descansoSegundos: null,
      });

      const modificado = ejercicioGuardado(escenario, 11);
      expect(modificado.descansoSegundos).toBeNull();
      expect(modificado.indicaciones?.valor).toBe('Bajar lento');
      expect(modificado.orden).toBe(1);
    });

    it('con un ejercicio inexistente da 404 y no guarda', async () => {
      const escenario = crearEscenario();

      await esperarError(
        escenario.modificar.ejecutar({ ...base, ejercicioId: 99, orden: 1 }),
        'NO_ENCONTRADO',
        MENSAJE_EJERCICIO_NO_ENCONTRADO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });
  });

  describe('quitar un ejercicio', () => {
    it('lo marca como eliminado y reordena los que quedan', async () => {
      const escenario = crearEscenario();

      await escenario.quitar.ejecutar({ ...base, ejercicioId: 11 });

      const guardada = escenario.repositorio.guardadas[0];
      expect(ejerciciosDelDia(guardada, 1)).toEqual([[12, 112, 1]]);
      const quitado = guardada.todosLosDias[0].todosLosEjercicios.find(
        (e) => e.id === 11,
      );
      expect(quitado?.eliminado).toBe(true);
    });

    it('un ejercicio ya quitado da 404 y no guarda de nuevo', async () => {
      const escenario = crearEscenario();
      await escenario.quitar.ejecutar({ ...base, ejercicioId: 11 });

      await esperarError(
        escenario.quitar.ejecutar({ ...base, ejercicioId: 11 }),
        'NO_ENCONTRADO',
        MENSAJE_EJERCICIO_NO_ENCONTRADO,
      );
      expect(escenario.repositorio.guardadas).toHaveLength(1);
    });
  });
});
