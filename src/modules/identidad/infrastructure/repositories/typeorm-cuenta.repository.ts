import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_CORREO_YA_EN_USO,
  ERROR_DNI_YA_TIENE_CUENTA,
} from '../../../common/domain/mensajes-error';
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
    try {
      const entidad = await this.repositorio.save(
        CuentaMapper.aEntidad(cuenta),
      );

      return CuentaMapper.aDominio(entidad);
    } catch (error) {
      if (this.esConflictoUnicidad(error)) {
        const alumnoYaTieneCuenta =
          cuenta.alumnoId !== null &&
          (await this.repositorio.exists({
            where: { alumno: { id: cuenta.alumnoId } },
          }));

        throw new DomainError(
          'VALIDACION',
          alumnoYaTieneCuenta
            ? ERROR_DNI_YA_TIENE_CUENTA
            : ERROR_CORREO_YA_EN_USO,
        );
      }

      throw error;
    }
  }

  private esConflictoUnicidad(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = (
      error as QueryFailedError & { driverError?: { code?: unknown } }
    ).driverError;

    return driverError?.code === '23505';
  }
}
