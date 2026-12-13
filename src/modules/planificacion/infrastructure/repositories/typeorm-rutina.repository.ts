import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { RutinaMapper } from '../mappers/rutina.mapper';

// Máximo del tipo integer de PostgreSQL, que es el de los ids.
const MAX_ID = 2_147_483_647;

// Toda la rutina: el mapper necesita días, ejercicios, series y semanas, y
// guardar sin las series o semanas cargadas las borraría.
const RELACIONES = {
  dias: { ejercicios: { series: true } },
  semanas: true,
};

@Injectable()
export class TypeOrmRutinaRepository extends RutinaRepository {
  constructor(
    @InjectRepository(RutinaEntity)
    private readonly repositorio: Repository<RutinaEntity>,
  ) {
    super();
  }

  async guardar(rutina: Rutina): Promise<RutinaGuardada> {
    const entidad = await this.repositorio.save(RutinaMapper.aEntidad(rutina));

    return RutinaMapper.aDominio(entidad);
  }

  async guardarVarias(rutinas: readonly Rutina[]): Promise<RutinaGuardada[]> {
    const entidades = rutinas.map((rutina) => RutinaMapper.aEntidad(rutina));
    const guardadas = await this.repositorio.manager.transaction((manager) =>
      manager.getRepository(RutinaEntity).save(entidades),
    );

    return guardadas.map((entidad) => RutinaMapper.aDominio(entidad));
  }

  async buscarPorId(id: number): Promise<RutinaGuardada | null> {
    // Un id fuera de rango no puede existir y haría fallar la consulta.
    if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
      return null;
    }

    const entidad = await this.repositorio.findOne({
      where: { id },
      relations: RELACIONES,
    });

    return entidad ? RutinaMapper.aDominio(entidad) : null;
  }

  async buscarPorAlumno(alumnoId: number): Promise<RutinaGuardada[]> {
    const entidades = await this.repositorio.find({
      where: { alumnoId },
      relations: RELACIONES,
      order: {
        fechaInicio: { direction: 'DESC', nulls: 'LAST' },
        id: 'DESC',
      },
    });

    return entidades.map((entidad) => RutinaMapper.aDominio(entidad));
  }

  async buscarPublicadasPorAlumno(alumnoId: number): Promise<RutinaGuardada[]> {
    const entidades = await this.repositorio.find({
      where: { alumnoId, estadoPublicacion: 'PUBLICADA' },
      relations: RELACIONES,
      order: {
        fechaInicio: { direction: 'DESC', nulls: 'LAST' },
        id: 'DESC',
      },
    });

    return entidades.map((entidad) => RutinaMapper.aDominio(entidad));
  }
}
