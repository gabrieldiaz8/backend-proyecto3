import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { RutinaMapper } from '../mappers/rutina.mapper';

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

  async eliminarBorrador(rutinaId: number): Promise<void> {
    await this.repositorio.manager.transaction(async (manager) => {
      // Las FK no usan cascade; se eliminan las tablas dependientes primero.
      await manager.query(
        `DELETE FROM serie_planificada
         WHERE ejercicio_rutina_id IN (
           SELECT er.id
           FROM ejercicio_rutina er
           INNER JOIN dia_entrenamiento d ON d.id = er.dia_id
           WHERE d.rutina_id = $1
         )`,
        [rutinaId],
      );
      await manager.query(
        `DELETE FROM ejercicio_rutina
         WHERE dia_id IN (
           SELECT id FROM dia_entrenamiento WHERE rutina_id = $1
         )`,
        [rutinaId],
      );
      await manager.query(
        'DELETE FROM dia_entrenamiento WHERE rutina_id = $1',
        [rutinaId],
      );
      await manager.query('DELETE FROM semana_rutina WHERE rutina_id = $1', [
        rutinaId,
      ]);
      await manager.query('DELETE FROM rutina WHERE id = $1', [rutinaId]);
    });
  }

  async buscarPorId(id: number): Promise<RutinaGuardada | null> {
    if (!esIdPersistente(id)) {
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
