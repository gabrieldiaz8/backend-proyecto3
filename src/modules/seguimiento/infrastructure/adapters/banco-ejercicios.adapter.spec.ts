import type { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import { EjercicioBanco } from '../../../banco/domain/ejercicio-banco';
import { BancoEjerciciosAdapter } from './banco-ejercicios.adapter';

describe('BancoEjerciciosAdapter', () => {
  let obtenerPorIds: jest.MockedFunction<
    EjercicioBancoQueryService['obtenerPorIds']
  >;
  let adaptador: BancoEjerciciosAdapter;

  beforeEach(() => {
    obtenerPorIds = jest.fn();
    adaptador = new BancoEjerciciosAdapter({ obtenerPorIds });
  });

  it('consulta los ids juntos y mapea solo el subconjunto devuelto por Banco', async () => {
    const ids = [2, 9, 2, 99];
    const ejercicios = [
      new EjercicioBanco(9, 'Sentadilla', 'Piernas'),
      new EjercicioBanco(2, 'Press banca', 'Pecho'),
    ];
    Object.freeze(ids);
    Object.freeze(ejercicios);
    ejercicios.forEach(Object.freeze);
    obtenerPorIds.mockResolvedValue(ejercicios);

    await expect(adaptador.buscarPorIds(ids)).resolves.toStrictEqual([
      { id: 9, nombre: 'Sentadilla' },
      { id: 2, nombre: 'Press banca' },
    ]);
    expect(obtenerPorIds).toHaveBeenCalledTimes(1);
    expect(obtenerPorIds).toHaveBeenCalledWith([2, 9, 2, 99]);
  });

  it('devuelve un arreglo vacío cuando Banco no encuentra ejercicios', async () => {
    obtenerPorIds.mockResolvedValue([]);

    await expect(adaptador.buscarPorIds([99])).resolves.toEqual([]);
    expect(obtenerPorIds).toHaveBeenCalledWith([99]);
  });

  it('omite Banco cuando el arreglo de ids está vacío', async () => {
    await expect(adaptador.buscarPorIds([])).resolves.toEqual([]);
    expect(obtenerPorIds).not.toHaveBeenCalled();
  });

  it('propaga el error original de Banco', async () => {
    const error = new Error('falló la consulta de ejercicios');
    obtenerPorIds.mockRejectedValue(error);

    await expect(adaptador.buscarPorIds([9])).rejects.toBe(error);
  });
});
