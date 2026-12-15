import { Injectable } from '@nestjs/common';
import { AlumnoRepository } from '../../domain/alumno.repository';

@Injectable()
export class PertenenciaService {
  constructor(private readonly alumnoRepository: AlumnoRepository) {}

  perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean> {
    return this.alumnoRepository.existeDeEntrenador(alumnoId, entrenadorId);
  }
}
