import { PertenenciaService } from '../../../identidad/application/pertenencia.service';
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

  it.each([2_147_483_648, -2_147_483_649, 1e21])(
    'US-05: trata el id fuera de rango %d como alumno inexistente',
    async (alumnoId) => {
      const { adaptador, perteneceAlEntrenador } = crearEscenario(true);

      expect(await adaptador.perteneceAlEntrenador(alumnoId, 10)).toBe(false);
      expect(perteneceAlEntrenador).not.toHaveBeenCalled();
    },
  );
});
