import { EntityManager, Repository } from 'typeorm';
import { Rutina } from '../../domain/rutina';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { TypeOrmRutinaRepository } from './typeorm-rutina.repository';

const crearRutina = (id: number, fechaInicio: string): Rutina =>
  Rutina.reconstituir({
    id,
    alumnoId: 3,
    nombre: `Rutina ${id}`,
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: 'PUBLICADA',
  });

const crearEntidad = (id: number, fechaInicio: string): RutinaEntity =>
  Object.assign(new RutinaEntity(), {
    id,
    alumnoId: 3,
    nombre: `Rutina ${id}`,
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: 'PUBLICADA',
    dias: [],
    semanas: [],
  });

describe('TypeOrmRutinaRepository', () => {
  it('US-11: guarda varias rutinas en una única transacción', async () => {
    const entidades = [
      crearEntidad(12, '2026-12-01'),
      crearEntidad(13, '2027-01-05'),
    ];
    const guardar = jest
      .fn<Promise<RutinaEntity[]>, [RutinaEntity[]]>()
      .mockResolvedValue(entidades);
    const getRepository = jest.fn().mockReturnValue({ save: guardar });
    const manager = {
      getRepository,
    } as unknown as EntityManager;
    const transaccion = jest.fn(
      async (operacion: (manager: EntityManager) => Promise<RutinaEntity[]>) =>
        operacion(manager),
    );
    const repositorioTypeOrm = {
      manager: { transaction: transaccion },
    } as unknown as Repository<RutinaEntity>;

    const repositorio = new TypeOrmRutinaRepository(repositorioTypeOrm);
    const guardadas = await repositorio.guardarVarias([
      crearRutina(12, '2026-12-01'),
      crearRutina(13, '2027-01-05'),
    ]);

    expect(transaccion).toHaveBeenCalledTimes(1);
    expect(getRepository).toHaveBeenCalledWith(RutinaEntity);
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar.mock.calls[0]?.[0]).toHaveLength(2);
    expect(guardadas.map(({ id }) => id)).toEqual([12, 13]);
  });
});
