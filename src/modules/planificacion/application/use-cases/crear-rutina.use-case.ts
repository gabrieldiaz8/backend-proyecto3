import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { Rutina } from '../../domain/rutina';
import { RutinaRepository } from '../../domain/rutina.repository';

export interface CrearRutinaEntrada {
  entrenadorId: number;
  alumnoId: number;
  nombre: unknown;
  descripcion?: unknown;
  duracionSemanas: unknown;
}

export interface CrearRutinaSalida {
  id: number;
  situacion: 'BORRADOR';
}

@Injectable()
export class CrearRutinaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
  ) {}

  async ejecutar(entrada: CrearRutinaEntrada): Promise<CrearRutinaSalida> {
    const { entrenadorId, alumnoId, nombre, descripcion, duracionSemanas } =
      entrada;

    const pertenece = await this.alumnoEntrenador.perteneceAlEntrenador(
      alumnoId,
      entrenadorId,
    );

    if (!pertenece) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const rutina = Rutina.crearBorrador({
      alumnoId,
      nombre,
      descripcion,
      duracionSemanas,
    });
    const guardada = await this.rutinaRepository.guardar(rutina);

    // Un borrador siempre tiene situación BORRADOR: no depende de fechas.
    return { id: guardada.id, situacion: 'BORRADOR' };
  }
}
