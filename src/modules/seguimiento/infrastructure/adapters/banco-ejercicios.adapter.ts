import { Inject, Injectable } from '@nestjs/common';
import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import type {
  EjercicioBancoResumenDto,
  EjerciciosBancoPort,
} from '../../application/ports/ejercicios-banco.port';

@Injectable()
export class BancoEjerciciosAdapter implements EjerciciosBancoPort {
  constructor(
    @Inject(EjercicioBancoQueryService)
    private readonly consultaBanco: Pick<
      EjercicioBancoQueryService,
      'obtenerPorIds'
    >,
  ) {}

  async buscarPorIds(ids: number[]): Promise<EjercicioBancoResumenDto[]> {
    if (ids.length === 0) {
      return [];
    }

    const ejercicios = await this.consultaBanco.obtenerPorIds(ids);
    return ejercicios.map(({ id, nombre }) => ({ id, nombre }));
  }
}
