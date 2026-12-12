import { Injectable } from '@nestjs/common';
import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import {
  EjercicioBancoPort,
  EjercicioBancoResumen,
} from '../../domain/ejercicio-banco.port';

// Máximo del tipo integer de PostgreSQL, que es el de los ids.
const MAX_ID = 2_147_483_647;

// Un id fuera de rango no puede existir y haría fallar la consulta.
const esIdValido = (id: number) =>
  Number.isInteger(id) && id >= 1 && id <= MAX_ID;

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
    const validos = ids.filter(esIdValido);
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
