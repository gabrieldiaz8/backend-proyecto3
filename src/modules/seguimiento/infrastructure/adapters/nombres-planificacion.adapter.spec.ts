import type { NombresDiasService } from '../../../planificacion/infrastructure/services/nombres-dias.service';
import { NombresPlanificacionAdapter } from './nombres-planificacion.adapter';

describe('NombresPlanificacionAdapter', () => {
  const obtenerNombresPorDiaIds: jest.MockedFunction<
    NombresDiasService['obtenerNombresPorDiaIds']
  > = jest.fn();
  const adaptador = new NombresPlanificacionAdapter({
    obtenerNombresPorDiaIds,
  });

  beforeEach(() => {
    obtenerNombresPorDiaIds.mockReset();
  });

  it('delega los identificadores en una sola llamada y conserva la respuesta', async () => {
    const nombres = [
      { diaId: 3, nombreDia: 'Piernas', nombreRutina: 'Fuerza' },
      { diaId: 8, nombreDia: 'Tren superior', nombreRutina: 'Hipertrofia' },
    ];
    obtenerNombresPorDiaIds.mockResolvedValue(nombres);

    await expect(adaptador.obtenerNombresDeDias([8, 3, 8])).resolves.toBe(
      nombres,
    );
    expect(obtenerNombresPorDiaIds.mock.calls).toEqual([[[8, 3, 8]]]);
  });

  it('conserva una respuesta vacía para identificadores sin coincidencias', async () => {
    obtenerNombresPorDiaIds.mockResolvedValue([]);

    await expect(adaptador.obtenerNombresDeDias([99])).resolves.toEqual([]);
    expect(obtenerNombresPorDiaIds.mock.calls).toEqual([[[99]]]);
  });

  it('conserva la respuesta parcial cuando Planificación omite un identificador', async () => {
    const nombres = [
      { diaId: 3, nombreDia: 'Piernas', nombreRutina: 'Fuerza' },
    ];
    obtenerNombresPorDiaIds.mockResolvedValue(nombres);

    await expect(adaptador.obtenerNombresDeDias([3, 99])).resolves.toBe(
      nombres,
    );
    expect(obtenerNombresPorDiaIds.mock.calls).toEqual([[[3, 99]]]);
  });

  it('delega una entrada vacía y devuelve la respuesta de Planificación', async () => {
    obtenerNombresPorDiaIds.mockResolvedValue([]);

    await expect(adaptador.obtenerNombresDeDias([])).resolves.toEqual([]);
    expect(obtenerNombresPorDiaIds.mock.calls).toEqual([[[]]]);
  });
});
