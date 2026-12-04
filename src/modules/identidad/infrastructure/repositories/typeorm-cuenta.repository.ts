import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cuenta } from '../../domain/cuenta';
import { CuentaRepository } from '../../domain/cuenta.repository';
import { Cuenta as CuentaEntity } from '../entities/cuenta.entity';
import { CuentaMapper } from '../mappers/cuenta.mapper';

@Injectable()
export class TypeOrmCuentaRepository extends CuentaRepository {
  constructor(
    @InjectRepository(CuentaEntity)
    private readonly repositorio: Repository<CuentaEntity>,
  ) {
    super();
  }

  async buscarPorCorreo(correo: string): Promise<Cuenta | null> {
    const entidad = await this.repositorio.findOne({
      where: { correo },
      relations: { entrenador: true, alumno: true },
    });

    return entidad ? CuentaMapper.aDominio(entidad) : null;
  }

  async guardar(cuenta: Cuenta): Promise<Cuenta> {
    const entidad = await this.repositorio.save(CuentaMapper.aEntidad(cuenta));

    return CuentaMapper.aDominio(entidad);
  }
}
