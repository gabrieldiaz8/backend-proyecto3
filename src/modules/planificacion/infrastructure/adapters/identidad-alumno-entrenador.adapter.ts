import { Injectable } from '@nestjs/common';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import { PertenenciaService } from '../../../identidad/application/services/pertenencia.service';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';

@Injectable()
export class IdentidadAlumnoEntrenadorAdapter extends AlumnoEntrenadorPort {
  constructor(private readonly pertenenciaService: PertenenciaService) {
    super();
  }

  async perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean> {
    if (!esIdPersistente(alumnoId)) {
      return false;
    }

    return this.pertenenciaService.perteneceAlEntrenador(
      alumnoId,
      entrenadorId,
    );
  }
}
