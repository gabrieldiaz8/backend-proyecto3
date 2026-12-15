import { Inject, Injectable } from '@nestjs/common';
import { PertenenciaService } from '../../../identidad/application/services/pertenencia.service';
import type { RelacionEntrenadorAlumnoPort } from '../../application/ports/relacion-entrenador-alumno.port';

@Injectable()
export class IdentidadPertenenciaAdapter implements RelacionEntrenadorAlumnoPort {
  constructor(
    @Inject(PertenenciaService)
    private readonly pertenenciaService: Pick<
      PertenenciaService,
      'perteneceAlEntrenador'
    >,
  ) {}

  esAlumnoDe(alumnoId: number, entrenadorId: number): Promise<boolean> {
    return this.pertenenciaService.perteneceAlEntrenador(
      alumnoId,
      entrenadorId,
    );
  }
}
