import type { PertenenciaService } from '../../../identidad/application/services/pertenencia.service';
import { IdentidadPertenenciaAdapter } from './identidad-pertenencia.adapter';

describe('IdentidadPertenenciaAdapter', () => {
  let perteneceAlEntrenador: jest.MockedFunction<
    PertenenciaService['perteneceAlEntrenador']
  >;
  let adaptador: IdentidadPertenenciaAdapter;

  beforeEach(() => {
    perteneceAlEntrenador = jest.fn();
    adaptador = new IdentidadPertenenciaAdapter({ perteneceAlEntrenador });
  });

  it.each([true, false])(
    'devuelve %s y delega una sola vez con el alumno antes del entrenador',
    async (pertenece) => {
      perteneceAlEntrenador.mockResolvedValue(pertenece);

      await expect(adaptador.esAlumnoDe(20, 7)).resolves.toBe(pertenece);
      expect(perteneceAlEntrenador).toHaveBeenCalledTimes(1);
      expect(perteneceAlEntrenador).toHaveBeenCalledWith(20, 7);
    },
  );

  it('propaga el error original de Identidad', async () => {
    const error = new Error('falló la consulta de pertenencia');
    perteneceAlEntrenador.mockRejectedValue(error);

    await expect(adaptador.esAlumnoDe(20, 7)).rejects.toBe(error);
  });
});
