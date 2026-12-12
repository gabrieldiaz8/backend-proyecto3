import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EjercicioBanco } from '../../domain/ejercicio-banco';
import {
  CriteriosEjercicioBanco,
  EjercicioBancoRepository,
} from '../../domain/ejercicio-banco.repository';
import { EjercicioBanco as EjercicioBancoEntity } from '../entities/ejercicio-banco.entity';
import { EjercicioBancoMapper } from '../mappers/ejercicio-banco.mapper';

const CARACTERES_LIKE = /[\\%_]/g;

const escaparLike = (texto: string): string =>
  texto.replace(CARACTERES_LIKE, '\\$&');

@Injectable()
export class TypeOrmEjercicioBancoRepository extends EjercicioBancoRepository {
  constructor(
    @InjectRepository(EjercicioBancoEntity)
    private readonly repositorio: Repository<EjercicioBancoEntity>,
  ) {
    super();
  }

  async buscar(criterios: CriteriosEjercicioBanco): Promise<EjercicioBanco[]> {
    const consulta = this.repositorio.createQueryBuilder('ejercicio');

    if (criterios.nombre !== undefined) {
      consulta.andWhere('ejercicio.nombre ILIKE :nombre', {
        nombre: `%${escaparLike(criterios.nombre)}%`,
      });
    }

    if (criterios.grupoMuscular !== undefined) {
      consulta.andWhere('ejercicio.grupoMuscular = :grupoMuscular', {
        grupoMuscular: criterios.grupoMuscular,
      });
    }

    const entidades = await consulta
      .orderBy('ejercicio.nombre', 'ASC')
      .getMany();

    return entidades.map((entidad) => EjercicioBancoMapper.aDominio(entidad));
  }

  async listarGruposMusculares(): Promise<string[]> {
    const filas = await this.repositorio
      .createQueryBuilder('ejercicio')
      .select('ejercicio.grupoMuscular', 'grupoMuscular')
      .distinct(true)
      .orderBy('ejercicio.grupoMuscular', 'ASC')
      .getRawMany<{ grupoMuscular: string }>();

    return filas.map((fila) => fila.grupoMuscular);
  }

  async obtenerPorIds(ids: number[]): Promise<EjercicioBanco[]> {
    const idsUnicos = [...new Set(ids)];

    if (idsUnicos.length === 0) {
      return [];
    }

    const entidades = await this.repositorio.find({
      where: { id: In(idsUnicos) },
    });

    return entidades.map((entidad) => EjercicioBancoMapper.aDominio(entidad));
  }
}
