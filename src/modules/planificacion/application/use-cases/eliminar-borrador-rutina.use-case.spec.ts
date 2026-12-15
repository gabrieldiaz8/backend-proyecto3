import { DomainError } from '../../../common/domain/domain.error';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaNoSePuedeEliminar } from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import { RutinaRepository } from '../../domain/rutina.repository';
import { EliminarBorradorRutinaUseCase } from './eliminar-borrador-rutina.use-case';

const ENTRENADOR_ID = 7;
const ALUMNO_ID = 3;

const crearRutina = (publicada: boolean): Rutina =>
  Rutina.reconstituir({
    id: 12,
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina de prueba',
    descripcion: null,
    fechaInicio: publicada ? '2026-12-20' : null,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: publicada ? 'PUBLICADA' : 'BORRADOR',
  });

const preparar = (rutina: Rutina, pertenece = true) => {
  const buscarPorId = jest.fn().mockResolvedValue(rutina);
  const eliminarBorrador = jest.fn().mockResolvedValue(undefined);
  const rutinaRepository = {
    buscarPorId,
    eliminarBorrador,
  } as unknown as RutinaRepository;
  const perteneceAlEntrenador = jest.fn().mockResolvedValue(pertenece);
  const alumnoEntrenador = {
    perteneceAlEntrenador,
  } as unknown as AlumnoEntrenadorPort;
  const caso = new EliminarBorradorRutinaUseCase(
    rutinaRepository,
    alumnoEntrenador,
  );

  return { caso, buscarPorId, perteneceAlEntrenador, eliminarBorrador };
};

describe('EliminarBorradorRutinaUseCase', () => {
  it('US-23: elimina el borrador del alumno propio', async () => {
    const rutina = crearRutina(false);
    const { caso, eliminarBorrador, perteneceAlEntrenador } = preparar(rutina);

    await caso.ejecutar({ entrenadorId: ENTRENADOR_ID, rutinaId: rutina.id! });

    expect(perteneceAlEntrenador).toHaveBeenCalledWith(
      ALUMNO_ID,
      ENTRENADOR_ID,
    );
    expect(eliminarBorrador).toHaveBeenCalledWith(rutina.id);
  });

  it('US-23: no elimina rutinas publicadas', async () => {
    const rutina = crearRutina(true);
    const { caso, eliminarBorrador } = preparar(rutina);

    await expect(
      caso.ejecutar({ entrenadorId: ENTRENADOR_ID, rutinaId: rutina.id! }),
    ).rejects.toBeInstanceOf(RutinaNoSePuedeEliminar);
    expect(eliminarBorrador).not.toHaveBeenCalled();
  });

  it('US-23: no permite eliminar un borrador de otro entrenador', async () => {
    const rutina = crearRutina(false);
    const { caso, eliminarBorrador } = preparar(rutina, false);

    await expect(
      caso.ejecutar({ entrenadorId: ENTRENADOR_ID, rutinaId: rutina.id! }),
    ).rejects.toMatchObject({ tipo: 'SIN_PERMISO' });
    expect(eliminarBorrador).not.toHaveBeenCalled();
  });

  it('US-23: devuelve 404 si la rutina no existe', async () => {
    const rutina = crearRutina(false);
    const { caso, buscarPorId, eliminarBorrador } = preparar(rutina);
    buscarPorId.mockResolvedValue(null);

    await expect(
      caso.ejecutar({ entrenadorId: ENTRENADOR_ID, rutinaId: 99 }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(eliminarBorrador).not.toHaveBeenCalled();
  });
});
