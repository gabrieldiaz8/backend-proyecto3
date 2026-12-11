import type { RegistroLecturaService } from '../../../registro/infrastructure/services/registro-lectura.service';
import { RegistroPesosAdapter } from './registro-pesos.adapter';

describe('RegistroPesosAdapter', () => {
  const listarEjercicioIdsConPeso: jest.MockedFunction<
    RegistroLecturaService['listarEjercicioIdsConPeso']
  > = jest.fn();
  const listarPesosPorEjercicio: jest.MockedFunction<
    RegistroLecturaService['listarPesosPorEjercicio']
  > = jest.fn();
  const adaptador = new RegistroPesosAdapter({
    listarEjercicioIdsConPeso,
    listarPesosPorEjercicio,
  });

  beforeEach(() => {
    listarEjercicioIdsConPeso.mockReset();
    listarPesosPorEjercicio.mockReset();
  });

  it('delega el listado por alumno y conserva los IDs y su orden', async () => {
    const ids = [9, 3, 12];
    Object.freeze(ids);
    listarEjercicioIdsConPeso.mockResolvedValue(ids);

    await expect(adaptador.listarEjercicioIdsConPeso(20)).resolves.toBe(ids);
    expect(listarEjercicioIdsConPeso.mock.calls).toEqual([[20]]);
    expect(listarPesosPorEjercicio).not.toHaveBeenCalled();
  });

  it('devuelve el listado vacío de ejercicios', async () => {
    listarEjercicioIdsConPeso.mockResolvedValue([]);

    await expect(adaptador.listarEjercicioIdsConPeso(20)).resolves.toEqual([]);
  });

  it('delega los dos IDs en orden y conserva cada peso, incluso el cero y los de la misma fecha', async () => {
    const pesos = [
      Object.freeze({ fecha: '2026-12-04', peso: 18.75 }),
      Object.freeze({ fecha: '2026-12-04', peso: 0 }),
      Object.freeze({ fecha: '2026-12-06', peso: 15.5 }),
    ];
    Object.freeze(pesos);
    listarPesosPorEjercicio.mockResolvedValue(pesos);

    await expect(adaptador.obtenerPesos(20, 9)).resolves.toBe(pesos);
    expect(listarPesosPorEjercicio.mock.calls).toEqual([[20, 9]]);
    expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
  });

  it('devuelve el listado vacío de pesos', async () => {
    listarPesosPorEjercicio.mockResolvedValue([]);

    await expect(adaptador.obtenerPesos(20, 9)).resolves.toEqual([]);
  });

  it('propaga el error original del listado de ejercicios', async () => {
    const error = new Error('Falló el listado de ejercicios.');
    listarEjercicioIdsConPeso.mockRejectedValue(error);

    await expect(adaptador.listarEjercicioIdsConPeso(20)).rejects.toBe(error);
  });

  it('propaga el error original de la consulta de pesos', async () => {
    const error = new Error('Falló la consulta de pesos.');
    listarPesosPorEjercicio.mockRejectedValue(error);

    await expect(adaptador.obtenerPesos(20, 9)).rejects.toBe(error);
  });
});
