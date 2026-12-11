import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { NombreDiaDto } from '../../application/dto/nombre-dia.dto';
import { DiaEntrenamiento } from '../entities/dia-entrenamiento.entity';

// Máximo del tipo integer de PostgreSQL, que es el de los ids.
const MAX_ID = 2_147_483_647;

const esIdPosible = (id: number): boolean =>
  Number.isInteger(id) && id >= 1 && id <= MAX_ID;

/**
 * Lectura que Planificación expone a otros módulos (Seguimiento) para mostrar
 * el nombre del día de entrenamiento y de su rutina en el historial.
 */
@Injectable()
export class NombresDiasService {
  constructor(
    @InjectRepository(DiaEntrenamiento)
    private readonly dias: Repository<DiaEntrenamiento>,
  ) {}

  /**
   * Incluye los días eliminados lógicamente (un registro viejo puede apuntar a
   * uno), omite los ids inexistentes y devuelve como máximo uno por id.
   */
  async obtenerNombresPorDiaIds(diaIds: number[]): Promise<NombreDiaDto[]> {
    // Un id fuera de rango no puede existir y haría fallar la consulta.
    const ids = [...new Set(diaIds.filter(esIdPosible))];
    if (ids.length === 0) {
      return [];
    }

    const dias = await this.dias.find({
      select: { id: true, nombre: true, rutina: { id: true, nombre: true } },
      where: { id: In(ids) },
      relations: { rutina: true },
      order: { id: 'ASC' },
    });

    return dias.map((dia) => ({
      diaId: dia.id,
      nombreDia: dia.nombre,
      nombreRutina: dia.rutina.nombre,
    }));
  }
}
