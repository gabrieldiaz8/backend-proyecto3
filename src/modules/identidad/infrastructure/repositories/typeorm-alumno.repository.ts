import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AlumnoConCuenta, AlumnoResumen } from '../../domain/alumno';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { Alumno as AlumnoEntity } from '../entities/alumno.entity';
import { Cuenta as CuentaEntity } from '../entities/cuenta.entity';
import { AlumnoMapper } from '../mappers/alumno.mapper';

@Injectable()
export class TypeOrmAlumnoRepository extends AlumnoRepository {
  constructor(
    @InjectRepository(AlumnoEntity)
    private readonly repositorio: Repository<AlumnoEntity>,
  ) {
    super();
  }

  async buscarPorDni(dni: string): Promise<AlumnoConCuenta | null> {
    const entidad = await this.repositorio.findOne({
      where: { dni },
      relations: { entrenador: true },
    });

    if (!entidad) {
      return null;
    }

    const tieneCuenta = await this.repositorio.manager.exists(CuentaEntity, {
      where: { alumno: { id: entidad.id } },
    });

    return {
      alumno: AlumnoMapper.aDominio(entidad),
      tieneCuenta,
    };
  }

  async listarPorEntrenador(entrenadorId: number): Promise<AlumnoResumen[]> {
    const entidades = await this.repositorio.find({
      where: { entrenador: { id: entrenadorId } },
      select: { id: true, nombre: true, apellido: true },
      order: { apellido: 'ASC', nombre: 'ASC' },
    });

    return entidades.map((entidad) => AlumnoMapper.aResumen(entidad));
  }

  existeDeEntrenador(alumnoId: number, entrenadorId: number): Promise<boolean> {
    return this.repositorio.exists({
      where: { id: alumnoId, entrenador: { id: entrenadorId } },
    });
  }
}
