import { Inject, Injectable } from '@nestjs/common';
import { NombresDiasService } from '../../../planificacion/infrastructure/services/nombres-dias.service';
import type {
  DiaRutinaResumenDto,
  NombresPlanificacionPort,
} from '../../application/ports/nombres-planificacion.port';

@Injectable()
export class NombresPlanificacionAdapter implements NombresPlanificacionPort {
  constructor(
    @Inject(NombresDiasService)
    private readonly nombresDias: Pick<
      NombresDiasService,
      'obtenerNombresPorDiaIds'
    >,
  ) {}

  obtenerNombresDeDias(diaIds: number[]): Promise<DiaRutinaResumenDto[]> {
    return this.nombresDias.obtenerNombresPorDiaIds(diaIds);
  }
}
