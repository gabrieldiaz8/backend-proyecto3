import { Injectable } from '@nestjs/common';
import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import {
  EjercicioBancoPort,
  EjercicioBancoResumen,
} from '../../domain/ejercicio-banco.port';

@Injectable()
export class BancoEjercicioAdapter extends EjercicioBancoPort {
  constructor(private readonly ejercicioBanco: EjercicioBancoQueryService) {
    super();
  }

  async existe(ejercicioBancoId: number): Promise<boolean> {
    const encontrados = await this.buscarResumenes([ejercicioBancoId]);
    return encontrados.some(({ id }) => id === ejercicioBancoId);
  }

  async buscarResumenes(ids: number[]): Promise<EjercicioBancoResumen[]> {
    const validos = ids.filter(esIdPersistente);
    if (validos.length === 0) {
      return [];
    }

    const ejercicios = await this.ejercicioBanco.obtenerPorIds(validos);
    return ejercicios.map(({ id, nombre, grupoMuscular }) => ({
      id,
      nombre,
      grupoMuscular,
    }));
  }
}
