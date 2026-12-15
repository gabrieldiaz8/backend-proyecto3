import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import {
  MENSAJE_DIA_NO_ENCONTRADO,
  MENSAJE_NOMBRE_DIA_REQUERIDO,
  MENSAJE_ORDEN_INVALIDO,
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
import { AgregarDiaUseCase } from './agregar-dia.use-case';
import { ModificarDiaUseCase } from './modificar-dia.use-case';
import { QuitarDiaUseCase } from './quitar-dia.use-case';

const HOY = '2026-12-10';
const RUTINA_ID = 12;
const ALUMNO_ID = 3;
const ENTRENADOR_ID = 7;
const OTRO_ENTRENADOR_ID = 8;
const ID_NUEVO = 100;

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
        ejercicios: [],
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

// Guarda en memoria y, como la base, les da id a los días nuevos.
class RutinaRepositoryFalso extends RutinaRepository {
  guardadas: RutinaGuardada[] = [];

  constructor(private readonly rutina: RutinaGuardada | null) {
    super();
  }

  buscarPorId(id: number): Promise<RutinaGuardada | null> {
    return Promise.resolve(id === this.rutina?.id ? this.rutina : null);
  }

  guardar(rutina: Rutina): Promise<RutinaGuardada> {
    const guardada = Rutina.reconstituir({
      id: rutina.id ?? RUTINA_ID,
      alumnoId: rutina.alumnoId,
      nombre: rutina.nombre.valor,
      descripcion: rutina.descripcion?.valor ?? null,
      fechaInicio: rutina.fechaInicio,
      fechaInicioFijada: rutina.fechaInicioFijada,
      duracionSemanas: rutina.duracionSemanas.valor,
      estadoPublicacion: rutina.estadoPublicacion,
      dias: rutina.todosLosDias.map((dia) =>
        DiaEntrenamiento.reconstituir({
          id: dia.id ?? ID_NUEVO,
          nombre: dia.nombre.valor,
          orden: dia.orden,
          eliminado: dia.eliminado,
          ejercicios: dia.todosLosEjercicios,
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

const crearEscenario = (rutina: RutinaGuardada | null = crearRutina()) => {
  const repositorio = new RutinaRepositoryFalso(rutina);
  const dependencias = [
    new AlumnoEntrenadorFalso(),
    repositorio,
    new RelojFijo(HOY),
  ] as const;

  return {
    repositorio,
    agregar: new AgregarDiaUseCase(...dependencias),
    modificar: new ModificarDiaUseCase(...dependencias),
    quitar: new QuitarDiaUseCase(...dependencias),
  };
};

const nombresYOrden = (rutina: Rutina) =>
  rutina.dias.map((dia) => [dia.id, dia.nombre.valor, dia.orden]);

const base = { entrenadorId: ENTRENADOR_ID, rutinaId: RUTINA_ID };

describe('Casos de uso de días de entrenamiento (US-06)', () => {
  describe('comunes a las tres operaciones', () => {
    const operaciones = [
      [
        'agregar',
        (e: ReturnType<typeof crearEscenario>, extra: object) =>
          e.agregar.ejecutar({ ...base, nombre: 'Día C', ...extra }),
      ],
      [
        'modificar',
        (e: ReturnType<typeof crearEscenario>, extra: object) =>
          e.modificar.ejecutar({ ...base, diaId: 1, nombre: 'X', ...extra }),
      ],
      [
        'quitar',
        (e: ReturnType<typeof crearEscenario>, extra: object) =>
          e.quitar.ejecutar({ ...base, diaId: 1, ...extra }),
      ],
    ] as const;

    it.each(operaciones)(
      '%s: con un alumno ajeno da 403 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario();

        await expect(
          operar(escenario, { entrenadorId: OTRO_ENTRENADOR_ID }),
        ).rejects.toMatchObject({
          tipo: 'SIN_PERMISO',
          message: ERROR_SIN_ACCESO_AL_ALUMNO,
        });
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      '%s: con una rutina inexistente da 404 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario();

        await expect(operar(escenario, { rutinaId: 99 })).rejects.toMatchObject(
          { tipo: 'NO_ENCONTRADO', message: MENSAJE_RUTINA_NO_ENCONTRADA },
        );
        expect(escenario.repositorio.guardadas).toHaveLength(0);
      },
    );

    it.each(operaciones)(
      '%s: sobre una rutina finalizada da 422 y no guarda',
      async (_nombre, operar) => {
        const escenario = crearEscenario(crearRutina('2026-01-05'));

        await expect(operar(escenario, {})).rejects.toMatchObject({
          tipo: 'VALIDACION',
          message: MENSAJE_RUTINA_FINALIZADA,
        });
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

  describe('agregar un día', () => {
    it('lo agrega al final y devuelve su id', async () => {
      const escenario = crearEscenario();

      const salida = await escenario.agregar.ejecutar({
        ...base,
        nombre: 'Día C',
      });

      expect(salida).toEqual({ dia_id: ID_NUEVO });
      expect(nombresYOrden(escenario.repositorio.guardadas[0])).toEqual([
        [1, 'Día A', 1],
        [2, 'Día B', 2],
        [ID_NUEVO, 'Día C', 3],
      ]);
    });

    it('sin nombre da 422 y no guarda', async () => {
      const escenario = crearEscenario();

      await expect(
        escenario.agregar.ejecutar({ ...base, nombre: '  ' }),
      ).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: MENSAJE_NOMBRE_DIA_REQUERIDO,
      });
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });
  });

  describe('modificar un día', () => {
    it('cambia el nombre y lo mueve, reordenando los demás', async () => {
      const escenario = crearEscenario();

      await escenario.modificar.ejecutar({
        ...base,
        diaId: 2,
        nombre: 'Día Pierna',
        orden: 1,
      });

      expect(nombresYOrden(escenario.repositorio.guardadas[0])).toEqual([
        [2, 'Día Pierna', 1],
        [1, 'Día A', 2],
      ]);
    });

    it('un campo ausente no cambia', async () => {
      const escenario = crearEscenario();

      await escenario.modificar.ejecutar({ ...base, diaId: 1, orden: 2 });

      expect(nombresYOrden(escenario.repositorio.guardadas[0])).toEqual([
        [2, 'Día B', 1],
        [1, 'Día A', 2],
      ]);
    });

    it('con un orden inválido da 422 y no guarda', async () => {
      const escenario = crearEscenario();

      await expect(
        escenario.modificar.ejecutar({ ...base, diaId: 1, orden: 3 }),
      ).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: MENSAJE_ORDEN_INVALIDO,
      });
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });

    it('con un día inexistente da 404 y no guarda', async () => {
      const escenario = crearEscenario();

      await expect(
        escenario.modificar.ejecutar({ ...base, diaId: 99, nombre: 'X' }),
      ).rejects.toMatchObject({
        tipo: 'NO_ENCONTRADO',
        message: MENSAJE_DIA_NO_ENCONTRADO,
      });
      expect(escenario.repositorio.guardadas).toHaveLength(0);
    });
  });

  describe('quitar un día', () => {
    it('lo marca como eliminado y reordena los que quedan', async () => {
      const escenario = crearEscenario();

      await escenario.quitar.ejecutar({ ...base, diaId: 1 });

      const guardada = escenario.repositorio.guardadas[0];
      expect(nombresYOrden(guardada)).toEqual([[2, 'Día B', 1]]);
      expect(guardada.todosLosDias.find((d) => d.id === 1)?.eliminado).toBe(
        true,
      );
    });

    it('un día ya quitado da 404 y no guarda de nuevo', async () => {
      const escenario = crearEscenario();
      await escenario.quitar.ejecutar({ ...base, diaId: 1 });

      await expect(
        escenario.quitar.ejecutar({ ...base, diaId: 1 }),
      ).rejects.toMatchObject({
        tipo: 'NO_ENCONTRADO',
        message: MENSAJE_DIA_NO_ENCONTRADO,
      });
      expect(escenario.repositorio.guardadas).toHaveLength(1);
    });
  });
});
