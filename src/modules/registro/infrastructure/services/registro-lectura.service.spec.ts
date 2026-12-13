import { Repository } from 'typeorm';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { RegistroLecturaService } from './registro-lectura.service';

describe(RegistroLecturaService.name, () => {
  const consulta = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    distinct: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
    getRawMany: jest.fn(),
  };
  const registros = {
    find: jest.fn(),
    createQueryBuilder: jest.fn().mockReturnValue(consulta),
  };
  const servicio = new RegistroLecturaService(
    registros as unknown as Repository<RegistroEntrenamientoEntity>,
  );
  const fecha = '2024-02-29';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('proyecta el historial del alumno con desempate por id descendente', async () => {
    registros.find.mockResolvedValue([
      { id: 3, fecha, diaId: 9, version: 2 },
      { id: 2, fecha, diaId: 8 },
      { id: 1, fecha: '2024-02-28', diaId: 9 },
    ]);

    expect(await servicio.listarPorAlumno(101)).toStrictEqual([
      { id: 3, fecha, diaId: 9 },
      { id: 2, fecha, diaId: 8 },
      { id: 1, fecha: '2024-02-28', diaId: 9 },
    ]);
    expect(registros.find).toHaveBeenCalledWith({
      where: { alumnoId: 101 },
      select: { id: true, fecha: true, diaId: true },
      order: { fecha: 'DESC', id: 'DESC' },
    });
  });

  it('devuelve listas vacías cuando no hay resultados', async () => {
    registros.find.mockResolvedValue([]);
    consulta.getRawMany.mockResolvedValue([]);

    expect(await servicio.listarPorAlumno(101)).toEqual([]);
    expect(await servicio.listarEjercicioIdsConPeso(101)).toEqual([]);
    expect(await servicio.listarPesosPorEjercicio(101, 112)).toEqual([]);
  });

  it('devuelve null si el registro no existe', async () => {
    consulta.getOne.mockResolvedValue(null);

    expect(await servicio.obtenerDetalle(3)).toBeNull();
    expect(consulta.where).toHaveBeenCalledWith('registro.id = :registroId', {
      registroId: 3,
    });
  });

  it('proyecta el detalle histórico con ejercicios y series ordenados', async () => {
    const cabecera = {
      id: 3,
      alumnoId: 101,
      diaId: 9,
      fecha,
      observacionGeneral: null,
    };
    const ejercicioHistorico = {
      ejercicioRutinaId: 20,
      ejercicioBancoId: 112,
      observacion: 'Observación histórica',
    };
    const ejercicioSinSeries = {
      ejercicioRutinaId: 10,
      ejercicioBancoId: 113,
      observacion: null,
      plan: null,
      series: [],
    };
    const series = [
      { numero: 1, peso: 0, repeticiones: null },
      { numero: 2, peso: 72.35, repeticiones: 10 },
      { numero: 3, peso: null, repeticiones: 8 },
    ];
    const plan = {
      semana: 2,
      rir: null,
      series: [
        { numero: 1, repeticiones: 10 },
        { numero: 2, repeticiones: 8 },
      ],
    };
    consulta.getOne.mockResolvedValue({
      ...cabecera,
      version: 4,
      ejercicios: [
        {
          ...ejercicioHistorico,
          id: 7,
          plan: { ...plan, series: [...plan.series].reverse() },
          series: series.map((serie) => ({ ...serie, id: serie.numero })),
        },
        { ...ejercicioSinSeries, id: 8 },
      ],
    });

    expect(await servicio.obtenerDetalle(3)).toStrictEqual({
      ...cabecera,
      ejercicios: [{ ...ejercicioHistorico, plan, series }, ejercicioSinSeries],
    });
    expect(consulta.leftJoinAndSelect).toHaveBeenCalledWith(
      'registro.ejercicios',
      'ejercicio',
    );
    expect(consulta.leftJoinAndSelect).toHaveBeenCalledWith(
      'ejercicio.series',
      'serie',
    );
    expect(consulta.orderBy).toHaveBeenCalledWith('ejercicio.id', 'ASC');
    expect(consulta.addOrderBy).toHaveBeenCalledWith('serie.numero', 'ASC');
  });

  it('consulta ids distintos del alumno con peso registrado y los convierte a números', async () => {
    consulta.getRawMany.mockResolvedValue([
      { ejercicioBancoId: '112' },
      { ejercicioBancoId: 113 },
    ]);

    expect(await servicio.listarEjercicioIdsConPeso(101)).toEqual([112, 113]);
    expect(consulta.where).toHaveBeenCalledWith(
      'registro.alumnoId = :alumnoId',
      {
        alumnoId: 101,
      },
    );
    expect(consulta.andWhere).toHaveBeenCalledWith('serie.peso IS NOT NULL');
    expect(consulta.distinct).toHaveBeenCalled();
  });

  it('convierte los pesos y conserva cero y los pesos repetidos de una fecha', async () => {
    consulta.getRawMany.mockResolvedValue([
      { fecha: '2024-02-28', peso: '0' },
      { fecha, peso: '72.35' },
      { fecha, peso: '72.35' },
    ]);

    expect(await servicio.listarPesosPorEjercicio(101, 112)).toStrictEqual([
      { fecha: '2024-02-28', peso: 0 },
      { fecha, peso: 72.35 },
      { fecha, peso: 72.35 },
    ]);
    expect(consulta.where).toHaveBeenCalledWith(
      'registro.alumnoId = :alumnoId',
      {
        alumnoId: 101,
      },
    );
    expect(consulta.andWhere).toHaveBeenCalledWith('serie.peso IS NOT NULL');
    expect(consulta.andWhere).toHaveBeenCalledWith(
      'ejercicio.ejercicioBancoId = :ejercicioBancoId',
      { ejercicioBancoId: 112 },
    );
    expect(consulta.orderBy).toHaveBeenCalledWith('registro.fecha', 'ASC');
    expect(consulta.distinct).not.toHaveBeenCalled();
  });
});

describe(`${RegistroLecturaService.name}.fechaUltimoRegistro`, () => {
  it('busca la última fecha de la rutina sin excluir días eliminados', async () => {
    const consulta = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn(),
      getRawOne: jest.fn().mockResolvedValue({ fecha: '2026-12-07' }),
    };
    const registros = {
      createQueryBuilder: jest.fn().mockReturnValue(consulta),
    } as unknown as Repository<RegistroEntrenamientoEntity>;

    const fecha = await new RegistroLecturaService(
      registros,
    ).fechaUltimoRegistro(9);

    expect(fecha).toBe('2026-12-07');
    expect(consulta.innerJoin).toHaveBeenCalledWith(
      'dia_entrenamiento',
      'dia',
      '"dia"."id" = "registro"."dia_id"',
    );
    expect(consulta.where).toHaveBeenCalledWith(
      '"dia"."rutina_id" = :rutinaId',
      { rutinaId: 9 },
    );
    expect(consulta.andWhere).not.toHaveBeenCalled();
  });

  it('devuelve null cuando no hay registros', async () => {
    const consulta = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ fecha: null }),
    };
    const registros = {
      createQueryBuilder: jest.fn().mockReturnValue(consulta),
    } as unknown as Repository<RegistroEntrenamientoEntity>;

    await expect(
      new RegistroLecturaService(registros).fechaUltimoRegistro(9),
    ).resolves.toBeNull();
  });
});
