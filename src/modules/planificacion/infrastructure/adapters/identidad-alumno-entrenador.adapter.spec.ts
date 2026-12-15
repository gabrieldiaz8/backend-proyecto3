import { PertenenciaService } from '../../../identidad/application/services/pertenencia.service';
import { IdentidadAlumnoEntrenadorAdapter } from './identidad-alumno-entrenador.adapter';

const crearEscenario = (pertenece: boolean) => {
  const perteneceAlEntrenador = jest.fn().mockResolvedValue(pertenece);
  const adaptador = new IdentidadAlumnoEntrenadorAdapter({
    perteneceAlEntrenador,
  } as unknown as PertenenciaService);

  return { adaptador, perteneceAlEntrenador };
};

describe('IdentidadAlumnoEntrenadorAdapter', () => {
  it.each([true, false])(
    'US-05: devuelve la respuesta de PertenenciaService (%s)',
    async (pertenece) => {
      const { adaptador, perteneceAlEntrenador } = crearEscenario(pertenece);

      expect(await adaptador.perteneceAlEntrenador(20, 10)).toBe(pertenece);
      expect(perteneceAlEntrenador).toHaveBeenCalledWith(20, 10);
    },
  );

  it('delega el máximo identificador permitido', async () => {
    const { adaptador, perteneceAlEntrenador } = crearEscenario(true);

    expect(await adaptador.perteneceAlEntrenador(2_147_483_647, 10)).toBe(true);
    expect(perteneceAlEntrenador).toHaveBeenCalledWith(2_147_483_647, 10);
  });

  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    -Infinity,
    2_147_483_648,
    -2_147_483_649,
    1e21,
  ])(
    'US-05: trata el id inválido %d como alumno inexistente',
    async (alumnoId) => {
      const { adaptador, perteneceAlEntrenador } = crearEscenario(true);

      expect(await adaptador.perteneceAlEntrenador(alumnoId, 10)).toBe(false);
      expect(perteneceAlEntrenador).not.toHaveBeenCalled();
    },
  );
});
