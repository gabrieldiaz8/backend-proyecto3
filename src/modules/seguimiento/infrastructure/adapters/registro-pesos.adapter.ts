import { Inject, Injectable } from '@nestjs/common';
import { RegistroLecturaService } from '../../../registro/infrastructure/services/registro-lectura.service';
import type { PesosRegistradosPort } from '../../application/ports/pesos-registrados.port';
import type { PesoRegistrado } from '../../domain/progresion';

@Injectable()
export class RegistroPesosAdapter implements PesosRegistradosPort {
  constructor(
    @Inject(RegistroLecturaService)
    private readonly lectura: Pick<
      RegistroLecturaService,
      'listarEjercicioIdsConPeso' | 'listarPesosPorEjercicio'
    >,
  ) {}

  listarEjercicioIdsConPeso(alumnoId: number): Promise<number[]> {
    return this.lectura.listarEjercicioIdsConPeso(alumnoId);
  }

  obtenerPesos(
    alumnoId: number,
    ejercicioBancoId: number,
  ): Promise<PesoRegistrado[]> {
    return this.lectura.listarPesosPorEjercicio(alumnoId, ejercicioBancoId);
  }
}
