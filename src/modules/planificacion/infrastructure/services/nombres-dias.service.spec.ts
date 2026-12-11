import { In, Repository } from 'typeorm';
import { DiaEntrenamiento } from '../entities/dia-entrenamiento.entity';
import { NombresDiasService } from './nombres-dias.service';

describe(NombresDiasService.name, () => {
  const dias = { find: jest.fn() };
  const servicio = new NombresDiasService(
    dias as unknown as Repository<DiaEntrenamiento>,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    dias.find.mockResolvedValue([]);
  });

  it('devuelve el nombre del día de entrenamiento y el de su rutina', async () => {
    dias.find.mockResolvedValue([
      { id: 3, nombre: 'Día A', rutina: { id: 1, nombre: 'Fuerza' } },
      { id: 8, nombre: 'Día B', rutina: { id: 2, nombre: 'Hipertrofia' } },
    ]);

    expect(await servicio.obtenerNombresPorDiaIds([8, 3])).toStrictEqual([
      { diaId: 3, nombreDia: 'Día A', nombreRutina: 'Fuerza' },
      { diaId: 8, nombreDia: 'Día B', nombreRutina: 'Hipertrofia' },
    ]);
  });

  it('no filtra los días eliminados lógicamente', async () => {
    await servicio.obtenerNombresPorDiaIds([3]);

    const [[opciones]] = dias.find.mock.calls as [{ where: object }][];
    expect(opciones.where).toStrictEqual({ id: In([3]) });
  });

  it('consulta una sola vez cada id repetido', async () => {
    await servicio.obtenerNombresPorDiaIds([3, 3, 4, 3]);

    expect(dias.find).toHaveBeenCalledTimes(1);
    expect(dias.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: In([3, 4]) } }),
    );
  });

  it('omite los ids que no pueden existir y consulta el resto', async () => {
    await servicio.obtenerNombresPorDiaIds([0, -1, 1.5, 2_147_483_648, NaN, 5]);

    expect(dias.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: In([5]) } }),
    );
  });

  it.each([
    ['una lista vacía', []],
    ['solo ids imposibles', [0, 2_147_483_648, 2.5]],
  ])(
    'con %s devuelve una lista vacía sin consultar la base',
    async (_, ids) => {
      expect(await servicio.obtenerNombresPorDiaIds(ids)).toEqual([]);
      expect(dias.find).not.toHaveBeenCalled();
    },
  );
});
