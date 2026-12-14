import type { EntityManager, Repository } from 'typeorm';
import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import { ConflictoVersionRegistroEntrenamiento } from '../../domain/registro-entrenamiento.repository';
import { RegistroEjercicioEntity } from '../entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from '../entities/serie-realizada.entity';
import { RegistroEntrenamientoMapper } from '../mappers/registro-entrenamiento.mapper';
import { TypeOrmRegistroEntrenamientoRepository } from './typeorm-registro-entrenamiento.repository';

const CLAVE = { alumnoId: 7, diaId: 9, fecha: '2026-11-20' };
const PLAN = {
  semana: 2,
  rir: null,
  series: [{ numero: 1, repeticiones: 10 }],
};

function serie(id: number, numero: number, peso: number) {
  return Object.assign(new SerieRealizadaEntity(), {
    id,
    numero,
    peso,
    repeticiones: null,
  });
}

function ejercicio(
  id: number,
  ejercicioRutinaId: number,
  series: SerieRealizadaEntity[],
) {
  return Object.assign(new RegistroEjercicioEntity(), {
    id,
    ejercicioRutinaId,
    ejercicioBancoId: ejercicioRutinaId + 100,
    observacion: 'Observación histórica',
    plan: PLAN,
    series,
  });
}

function guardado(version: number, ejercicios: RegistroEjercicioEntity[]) {
  return Object.assign(new RegistroEntrenamientoEntity(), CLAVE, {
    id: 40,
    version,
    observacionGeneral: 'Entrenamiento',
    ejercicios,
  });
}

describe(TypeOrmRegistroEntrenamientoRepository, () => {
  const manager = {
    insert: jest.fn(),
    update: jest.fn<
      Promise<{ affected: number }>,
      [unknown, unknown, { version?: () => string } & Record<string, unknown>]
    >(),
    delete: jest.fn(),
    find: jest.fn(),
    findOneOrFail: jest.fn(),
  };
  const findOne = jest.fn();
  const transaction = jest.fn(
    async (operacion: (manager: EntityManager) => Promise<unknown>) =>
      operacion(manager as unknown as EntityManager),
  );
  const repositorio = new TypeOrmRegistroEntrenamientoRepository({
    findOne,
    manager: { transaction },
  } as unknown as Repository<RegistroEntrenamientoEntity>);

  beforeEach(() => {
    jest.clearAllMocks();
    manager.update.mockResolvedValue({ affected: 1 });
  });

  it('devuelve null cuando no hay registro para la fecha del día de entrenamiento', async () => {
    findOne.mockResolvedValueOnce(null);
    await expect(
      repositorio.buscarPorAlumnoDiaYFecha(7, 9, CLAVE.fecha),
    ).resolves.toBeNull();
    expect(findOne).toHaveBeenCalledWith({
      where: CLAVE,
      relations: { ejercicios: { series: true } },
    });
  });

  it('recupera el agregado, sus ejercicios históricos y su versión', async () => {
    const entidad = guardado(3, [ejercicio(51, 12, [serie(61, 1, 0)])]);
    findOne.mockResolvedValueOnce(entidad);

    await expect(
      repositorio.buscarPorAlumnoDiaYFecha(7, 9, CLAVE.fecha),
    ).resolves.toEqual({
      registro: RegistroEntrenamientoMapper.aDominio(entidad),
      version: 3,
    });
  });

  it('inserta raíz, ejercicios y series en una transacción y devuelve la identidad y versión inicial', async () => {
    const registro = RegistroEntrenamiento.crear(
      {
        ...CLAVE,
        observacionGeneral: 'Entrenamiento',
        ejercicios: [
          { ejercicioRutinaId: 12, ejercicioBancoId: 112, plan: PLAN },
          { ejercicioRutinaId: 13, ejercicioBancoId: 113, plan: PLAN },
        ],
      },
      CLAVE.fecha,
    );
    registro.aplicarCarga(
      new Map([[12, [{ numero: 1, peso: 0 }, { numero: 2 }]]]),
      new Map([[12, 112]]),
    );
    const entidad = guardado(1, [
      ejercicio(51, 12, [serie(61, 1, 0)]),
      ejercicio(52, 13, []),
    ]);
    manager.insert
      .mockResolvedValueOnce({ identifiers: [{ id: 40 }] })
      .mockResolvedValueOnce({ identifiers: [{ id: 51 }] })
      .mockResolvedValueOnce({ identifiers: [{ id: 61 }] })
      .mockResolvedValueOnce({ identifiers: [{ id: 52 }] });
    manager.findOneOrFail.mockResolvedValueOnce(entidad);

    await expect(repositorio.guardar(registro)).resolves.toMatchObject({
      registro: { id: 40 },
      version: 1,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(manager.insert.mock.calls).toEqual([
      [
        RegistroEntrenamientoEntity,
        { ...CLAVE, observacionGeneral: 'Entrenamiento', version: 1 },
      ],
      [
        RegistroEjercicioEntity,
        {
          registro: { id: 40 },
          ejercicioRutinaId: 12,
          ejercicioBancoId: 112,
          observacion: null,
          plan: PLAN,
        },
      ],
      [
        SerieRealizadaEntity,
        { ejercicio: { id: 51 }, numero: 1, peso: 0, repeticiones: null },
      ],
      [
        RegistroEjercicioEntity,
        {
          registro: { id: 40 },
          ejercicioRutinaId: 13,
          ejercicioBancoId: 113,
          observacion: null,
          plan: PLAN,
        },
      ],
    ]);
    expect(manager.findOneOrFail).toHaveBeenCalledWith(
      RegistroEntrenamientoEntity,
      {
        where: { id: 40 },
        relations: { ejercicios: { series: true } },
      },
    );
  });

  it('incrementa la versión y reconcilia por IDs y números conservando planes e historial', async () => {
    const historico = ejercicio(53, 14, [serie(65, 1, 32)]);
    const originales = [
      ejercicio(51, 12, [serie(61, 1, 20), serie(62, 2, 10)]),
      ejercicio(52, 13, [serie(64, 1, 12)]),
      historico,
    ];
    const registro = RegistroEntrenamientoMapper.aDominio(
      guardado(3, originales),
    );
    registro.aplicarCarga(
      new Map([
        [
          12,
          [
            { numero: 1, peso: 0 },
            { numero: 3, repeticiones: 8 },
          ],
        ],
        [13, []],
        [15, []],
      ]),
      new Map([
        [12, 112],
        [13, 113],
        [15, 115],
      ]),
    );
    manager.find.mockResolvedValueOnce(originales);
    manager.insert
      .mockResolvedValueOnce({ identifiers: [{ id: 66 }] })
      .mockResolvedValueOnce({ identifiers: [{ id: 54 }] });
    const persistido = guardado(4, [
      ejercicio(51, 12, [
        serie(61, 1, 0),
        Object.assign(serie(66, 3, 0), { peso: null, repeticiones: 8 }),
      ]),
      ejercicio(52, 13, []),
      historico,
      Object.assign(ejercicio(54, 15, []), { plan: null, observacion: null }),
    ]);
    manager.findOneOrFail.mockResolvedValueOnce(persistido);

    await expect(repositorio.guardar(registro, 3)).resolves.toEqual({
      registro,
      version: 4,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    const incremento = manager.update.mock.calls[0][2].version;
    expect(manager.update).toHaveBeenNthCalledWith(
      1,
      RegistroEntrenamientoEntity,
      {
        ...CLAVE,
        id: 40,
        version: 3,
      },
      { observacionGeneral: 'Entrenamiento', version: incremento },
    );
    expect(incremento?.()).toBe('"version" + 1');
    expect(manager.find).toHaveBeenCalledWith(RegistroEjercicioEntity, {
      where: { registro: { id: 40 } },
      relations: { series: true },
    });
    expect(manager.update).toHaveBeenCalledTimes(2);
    expect(manager.update).toHaveBeenNthCalledWith(
      2,
      SerieRealizadaEntity,
      61,
      { peso: 0, repeticiones: null },
    );
    expect(manager.delete.mock.calls).toEqual([
      [SerieRealizadaEntity, [62]],
      [SerieRealizadaEntity, [64]],
    ]);
    expect(manager.insert.mock.calls).toEqual([
      [
        SerieRealizadaEntity,
        { ejercicio: { id: 51 }, numero: 3, peso: null, repeticiones: 8 },
      ],
      [
        RegistroEjercicioEntity,
        {
          registro: { id: 40 },
          ejercicioRutinaId: 15,
          ejercicioBancoId: 115,
          observacion: null,
          plan: null,
        },
      ],
    ]);
  });

  it.each([undefined, 0, 1.5])(
    'rechaza la versión esperada inválida %s',
    async (version) => {
      const registro = RegistroEntrenamientoMapper.aDominio(guardado(3, []));
      await expect(repositorio.guardar(registro, version)).rejects.toThrow(
        'versión esperada válida',
      );
      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.insert).not.toHaveBeenCalled();
    },
  );

  it('rechaza una versión desactualizada sin reconciliar entidades hijas', async () => {
    const registro = RegistroEntrenamientoMapper.aDominio(
      guardado(3, [ejercicio(51, 12, [])]),
    );
    manager.update.mockResolvedValueOnce({ affected: 0 });

    await expect(repositorio.guardar(registro, 3)).rejects.toBeInstanceOf(
      ConflictoVersionRegistroEntrenamiento,
    );
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(manager.find).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
    expect(manager.findOneOrFail).not.toHaveBeenCalled();
  });

  it('propaga una colisión de unicidad al crear', async () => {
    const error = Object.assign(new Error('Clave duplicada'), {
      code: '23505',
    });
    manager.insert.mockRejectedValueOnce(error);
    const registro = RegistroEntrenamiento.crear(
      { ...CLAVE, ejercicios: [] },
      CLAVE.fecha,
    );

    await expect(repositorio.guardar(registro)).rejects.toBe(error);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(manager.insert).toHaveBeenCalledTimes(1);
    expect(manager.findOneOrFail).not.toHaveBeenCalled();
  });

  it('propaga un error posterior al incremento desde la misma transacción', async () => {
    const original = ejercicio(51, 12, [serie(61, 1, 20)]);
    const registro = RegistroEntrenamientoMapper.aDominio(
      guardado(3, [original]),
    );
    registro.aplicarCarga(new Map([[12, []]]), new Map([[12, 112]]));
    const error = new Error('Falló la eliminación de series');
    manager.find.mockResolvedValueOnce([original]);
    manager.delete.mockRejectedValueOnce(error);

    await expect(repositorio.guardar(registro, 3)).rejects.toBe(error);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(SerieRealizadaEntity, [61]);
    expect(manager.findOneOrFail).not.toHaveBeenCalled();
  });
});
