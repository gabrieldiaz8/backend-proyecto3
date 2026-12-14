import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { DatosReconstituirRutina, Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import {
  ListarRutinasAlumnoEntrada,
  ListarRutinasAlumnoUseCase,
} from './listar-rutinas-alumno.use-case';

const ENTRENADOR_ID = 10;
const ALUMNO_ID = 20;
const HOY = '2026-06-15';

class AlumnoEntrenadorFalso extends AlumnoEntrenadorPort {
  private readonly duenios = new Map<number, number>([
    [ALUMNO_ID, ENTRENADOR_ID],
  ]);
  readonly consultas: number[] = [];

  perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean> {
    this.consultas.push(alumnoId);
    return Promise.resolve(this.duenios.get(alumnoId) === entrenadorId);
  }
}

class RutinaRepositoryFalso extends RutinaRepository {
  readonly buscarPorAlumno = jest.fn();

  guardar(): Promise<RutinaGuardada> {
    return Promise.reject(new Error('No se usa en este test.'));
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

  buscarPublicadasPorAlumno(): Promise<RutinaGuardada[]> {
    return Promise.resolve([]);
  }
}

const crearRutina = (
  cambios: Partial<DatosReconstituirRutina> & { id: number },
): RutinaGuardada =>
  Rutina.reconstituir({
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina',
    descripcion: null,
    fechaInicio: null,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: 'BORRADOR',
    ...cambios,
  }) as RutinaGuardada;

const crearEscenario = (rutinas: RutinaGuardada[] = []) => {
  const alumnoEntrenador = new AlumnoEntrenadorFalso();
  const repositorio = new RutinaRepositoryFalso();
  repositorio.buscarPorAlumno.mockResolvedValue(rutinas);
  const useCase = new ListarRutinasAlumnoUseCase(
    alumnoEntrenador,
    repositorio,
    new RelojFijo(HOY),
  );

  return { alumnoEntrenador, repositorio, useCase };
};

const crearEntrada = (
  cambios: Partial<ListarRutinasAlumnoEntrada> = {},
): ListarRutinasAlumnoEntrada => ({
  entrenadorId: ENTRENADOR_ID,
  alumnoId: ALUMNO_ID,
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

describe('ListarRutinasAlumnoUseCase', () => {
  it('US-03: mapea situación y fechas con el reloj y respeta el orden del repositorio', async () => {
    const rutinas = [
      crearRutina({
        id: 10,
        nombre: 'Vigente',
        fechaInicio: '2026-06-01',
        estadoPublicacion: 'PUBLICADA',
      }),
      crearRutina({ id: 11, nombre: 'Borrador' }),
      crearRutina({
        id: 12,
        nombre: 'Futura',
        fechaInicio: '2026-07-01',
        duracionSemanas: 2,
        estadoPublicacion: 'PUBLICADA',
      }),
      crearRutina({
        id: 13,
        nombre: 'Finalizada',
        fechaInicio: '2026-01-01',
        estadoPublicacion: 'PUBLICADA',
      }),
    ];
    const { repositorio, useCase } = crearEscenario(rutinas);

    const resultado = await useCase.ejecutar(crearEntrada());

    expect(resultado).toEqual([
      {
        id: 10,
        nombre: 'Vigente',
        situacion: 'VIGENTE',
        fecha_inicio: '2026-06-01',
        fecha_fin: '2026-06-28',
      },
      {
        id: 11,
        nombre: 'Borrador',
        situacion: 'BORRADOR',
        fecha_inicio: null,
        fecha_fin: null,
      },
      {
        id: 12,
        nombre: 'Futura',
        situacion: 'FUTURA',
        fecha_inicio: '2026-07-01',
        fecha_fin: '2026-07-14',
      },
      {
        id: 13,
        nombre: 'Finalizada',
        situacion: 'FINALIZADA',
        fecha_inicio: '2026-01-01',
        fecha_fin: '2026-01-28',
      },
    ]);
    expect(repositorio.buscarPorAlumno).toHaveBeenCalledWith(ALUMNO_ID);
    expect(repositorio.buscarPorAlumno).toHaveBeenCalledTimes(1);
  });

  it('US-03: devuelve una lista vacía si el alumno no tiene rutinas', async () => {
    const { useCase } = crearEscenario([]);

    await expect(useCase.ejecutar(crearEntrada())).resolves.toEqual([]);
  });

  it.each([
    ['ajeno', { entrenadorId: 99 }],
    ['inexistente', { alumnoId: 999 }],
  ])(
    'US-03: rechaza un alumno %s por falta de acceso y no consulta las rutinas',
    async (_caso, cambios) => {
      const { repositorio, useCase } = crearEscenario();

      const error = await capturarError(
        useCase.ejecutar(crearEntrada(cambios)),
      );

      expect(error).toBeInstanceOf(DomainError);
      expect(error.tipo).toBe('SIN_PERMISO');
      expect(error.message).toBe(ERROR_SIN_ACCESO_AL_ALUMNO);
      expect(repositorio.buscarPorAlumno).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['vacío (Number("") = 0)', 0],
    ['no numérico', Number.NaN],
    ['decimal', 1.5],
    ['fuera de rango', 99_999_999_999],
  ])(
    'US-03: rechaza un alumno_id %s con 403 y no consulta las rutinas',
    async (_caso, alumnoId) => {
      const { repositorio, useCase } = crearEscenario();

      const error = await capturarError(
        useCase.ejecutar(crearEntrada({ alumnoId })),
      );

      expect(error).toBeInstanceOf(DomainError);
      expect(error.tipo).toBe('SIN_PERMISO');
      expect(error.message).toBe(ERROR_SIN_ACCESO_AL_ALUMNO);
      expect(repositorio.buscarPorAlumno).not.toHaveBeenCalled();
    },
  );
});
