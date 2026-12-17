import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import {
  MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_INVALIDA,
  MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
  MENSAJE_NOMBRE_RUTINA_REQUERIDO,
} from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import {
  CrearRutinaEntrada,
  CrearRutinaUseCase,
} from './crear-rutina.use-case';

const ENTRENADOR_ID = 10;
const ALUMNO_ID = 20;
const RUTINA_ID = 12;

class AlumnoEntrenadorFalso extends AlumnoEntrenadorPort {
  private readonly entrenadorPorAlumno = new Map<number, number>([
    [ALUMNO_ID, ENTRENADOR_ID],
  ]);

  perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean> {
    return Promise.resolve(
      this.entrenadorPorAlumno.get(alumnoId) === entrenadorId,
    );
  }
}

class RutinaRepositoryFalso extends RutinaRepository {
  guardadas: Rutina[] = [];

  guardar(rutina: Rutina): Promise<RutinaGuardada> {
    this.guardadas.push(rutina);
    return Promise.resolve({ ...rutina, id: RUTINA_ID } as RutinaGuardada);
  }

  guardarVarias(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }

  eliminarBorrador(): Promise<void> {
    return Promise.resolve();
  }

  buscarPorId(): Promise<RutinaGuardada | null> {
    return Promise.resolve(null);
  }

  buscarPorAlumno(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }

  buscarPublicadasPorAlumno(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }
}

const crearEscenario = () => {
  const repositorio = new RutinaRepositoryFalso();
  const useCase = new CrearRutinaUseCase(
    new AlumnoEntrenadorFalso(),
    repositorio,
  );

  return { repositorio, useCase };
};

const crearEntrada = (
  cambios: Partial<CrearRutinaEntrada> = {},
): CrearRutinaEntrada => ({
  entrenadorId: ENTRENADOR_ID,
  alumnoId: ALUMNO_ID,
  nombre: 'Hipertrofia 1',
  descripcion: 'opcional',
  duracionSemanas: 4,
  ...cambios,
});

const capturarError = async (
  promesa: Promise<unknown>,
): Promise<DomainError> => {
  try {
    await promesa;
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

describe('CrearRutinaUseCase', () => {
  it('US-05: guarda el borrador de un alumno propio y devuelve id y situación', async () => {
    const { repositorio, useCase } = crearEscenario();

    const resultado = await useCase.ejecutar(crearEntrada());

    expect(resultado).toEqual({ id: RUTINA_ID, situacion: 'BORRADOR' });
    expect(repositorio.guardadas).toHaveLength(1);

    const [rutina] = repositorio.guardadas;
    expect(rutina.id).toBeNull();
    expect(rutina.alumnoId).toBe(ALUMNO_ID);
    expect(rutina.nombre.valor).toBe('Hipertrofia 1');
    expect(rutina.descripcion?.valor).toBe('opcional');
    expect(rutina.duracionSemanas.valor).toBe(4);
    expect(rutina.estadoPublicacion).toBe('BORRADOR');
    expect(rutina.fechaInicio).toBeNull();
    expect(rutina.fechaInicioFijada).toBe(false);
  });

  it.each([
    ['ajeno', { entrenadorId: 99 }],
    ['inexistente', { alumnoId: 999 }],
    [
      'ajeno, aunque los datos sean inválidos',
      { entrenadorId: 99, nombre: '' },
    ],
  ])(
    'US-05: rechaza un alumno %s por falta de acceso y no guarda nada',
    async (_caso, cambios) => {
      const { repositorio, useCase } = crearEscenario();

      const error = await capturarError(
        useCase.ejecutar(crearEntrada(cambios)),
      );

      expect(error).toBeInstanceOf(DomainError);
      expect(error.tipo).toBe('SIN_PERMISO');
      expect(error.message).toBe(ERROR_SIN_ACCESO_AL_ALUMNO);
      expect(repositorio.guardadas).toHaveLength(0);
    },
  );

  it.each([
    ['nombre ausente', { nombre: undefined }, MENSAJE_NOMBRE_RUTINA_REQUERIDO],
    [
      'nombre demasiado largo',
      { nombre: 'a'.repeat(101) },
      MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
    ],
    [
      'descripción demasiado larga',
      { descripcion: 'a'.repeat(501) },
      MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
    ],
    [
      'duración inválida',
      { duracionSemanas: 0 },
      MENSAJE_DURACION_RUTINA_INVALIDA,
    ],
  ])(
    'US-05: propaga el error de %s y no guarda nada',
    async (_caso, cambios, mensaje) => {
      const { repositorio, useCase } = crearEscenario();

      const error = await capturarError(
        useCase.ejecutar(crearEntrada(cambios)),
      );

      expect(error).toBeInstanceOf(DomainError);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(mensaje);
      expect(repositorio.guardadas).toHaveLength(0);
    },
  );
});
