import { DomainError } from '../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../common/domain/mensajes-error';
import { AlumnoEntrenadorPort } from '../domain/alumno-entrenador.port';
import { RutinaNoEncontrada } from '../domain/errors/rutina.errors';
import { RutinaGuardada, RutinaRepository } from '../domain/rutina.repository';

// Paso común de las escrituras sobre la estructura: la rutina debe existir
// (404) y su alumno debe ser del entrenador (403, RN-19).
export const cargarRutinaDelEntrenador = async (
  rutinaRepository: RutinaRepository,
  alumnoEntrenador: AlumnoEntrenadorPort,
  rutinaId: number,
  entrenadorId: number,
): Promise<RutinaGuardada> => {
  const rutina = await rutinaRepository.buscarPorId(rutinaId);
  if (!rutina) {
    throw new RutinaNoEncontrada();
  }

  const pertenece = await alumnoEntrenador.perteneceAlEntrenador(
    rutina.alumnoId,
    entrenadorId,
  );
  if (!pertenece) {
    throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
  }

  return rutina;
};
