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
}
