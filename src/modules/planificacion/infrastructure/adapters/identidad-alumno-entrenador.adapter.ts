import { Injectable } from '@nestjs/common';
import { PertenenciaService } from '../../../identidad/application/pertenencia.service';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';

// Máximo del tipo integer de PostgreSQL, que es el de los ids.
const MAX_ID = 2_147_483_647;

@Injectable()
export class IdentidadAlumnoEntrenadorAdapter extends AlumnoEntrenadorPort {
  constructor(private readonly pertenenciaService: PertenenciaService) {
    super();
  }

  async perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean> {
    // Un id fuera de rango no puede existir y haría fallar la consulta.
    if (Math.abs(alumnoId) > MAX_ID) {
      return false;
    }

    return this.pertenenciaService.perteneceAlEntrenador(
      alumnoId,
      entrenadorId,
    );
  }
}
