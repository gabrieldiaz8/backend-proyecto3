import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import { EjercicioBanco } from '../../../banco/domain/ejercicio-banco';
import { BancoEjercicioAdapter } from './banco-ejercicio.adapter';

const BANCO = [
  new EjercicioBanco(8, 'Sentadilla', 'Piernas'),
  new EjercicioBanco(9, 'Press banca', 'Pecho'),
];

const crearAdaptador = () => {
  const obtenerPorIds = jest.fn((ids: number[]) =>
    Promise.resolve(BANCO.filter(({ id }) => ids.includes(id))),
  );
  const adaptador = new BancoEjercicioAdapter({
    obtenerPorIds,
  } as unknown as EjercicioBancoQueryService);

  return { adaptador, obtenerPorIds };
};

describe('BancoEjercicioAdapter', () => {
  it('existe devuelve true si el ejercicio está en el banco', async () => {
    const { adaptador, obtenerPorIds } = crearAdaptador();

    await expect(adaptador.existe(8)).resolves.toBe(true);
    expect(obtenerPorIds).toHaveBeenCalledWith([8]);
  });

  it('existe devuelve false si el ejercicio no está en el banco', async () => {
    const { adaptador } = crearAdaptador();

    await expect(adaptador.existe(99)).resolves.toBe(false);
  });

  it.each([[2_147_483_648], [0], [-1], [1.5]])(
    'con el id %p devuelve false sin consultar el banco',
    async (id) => {
      const { adaptador, obtenerPorIds } = crearAdaptador();

      await expect(adaptador.existe(id)).resolves.toBe(false);
      expect(obtenerPorIds).not.toHaveBeenCalled();
    },
  );

  it('buscarResumenes pide todos los ids en una sola consulta', async () => {
    const { adaptador, obtenerPorIds } = crearAdaptador();

    await expect(adaptador.buscarResumenes([8, 9, 99])).resolves.toEqual([
      { id: 8, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      { id: 9, nombre: 'Press banca', grupoMuscular: 'Pecho' },
    ]);
    expect(obtenerPorIds).toHaveBeenCalledTimes(1);
    expect(obtenerPorIds).toHaveBeenCalledWith([8, 9, 99]);
  });

  it('buscarResumenes descarta los ids fuera de rango', async () => {
    const { adaptador, obtenerPorIds } = crearAdaptador();

    await adaptador.buscarResumenes([8, 2_147_483_648]);

    expect(obtenerPorIds).toHaveBeenCalledWith([8]);
  });
});
