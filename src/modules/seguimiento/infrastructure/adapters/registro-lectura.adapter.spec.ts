import type { RegistroDetalleDto } from '../../../registro/application/dto/registro-lectura.dto';
import type { RegistroLecturaService } from '../../../registro/infrastructure/services/registro-lectura.service';
import { RegistroLecturaAdapter } from './registro-lectura.adapter';

describe('RegistroLecturaAdapter', () => {
  const listarPorAlumno: jest.MockedFunction<
    RegistroLecturaService['listarPorAlumno']
  > = jest.fn();
  const obtenerDetalle: jest.MockedFunction<
    RegistroLecturaService['obtenerDetalle']
  > = jest.fn();
  const adaptador = new RegistroLecturaAdapter({
    listarPorAlumno,
    obtenerDetalle,
  });

  beforeEach(() => {
    listarPorAlumno.mockReset();
    obtenerDetalle.mockReset();
  });

  it('delega el listado y conserva las filas en el orden del proveedor', async () => {
    const registros = [
      Object.freeze({ id: 9, fecha: '2026-12-06', diaId: 3 }),
      Object.freeze({ id: 7, fecha: '2026-12-06', diaId: 5 }),
      Object.freeze({ id: 6, fecha: '2026-12-04', diaId: 2 }),
    ];
    Object.freeze(registros);
    listarPorAlumno.mockResolvedValue(registros);

    await expect(adaptador.listarPorAlumno(20)).resolves.toBe(registros);
    expect(listarPorAlumno.mock.calls).toEqual([[20]]);
    expect(obtenerDetalle).not.toHaveBeenCalled();
  });

  it('devuelve el listado vacío del proveedor', async () => {
    listarPorAlumno.mockResolvedValue([]);

    await expect(adaptador.listarPorAlumno(20)).resolves.toEqual([]);
  });

  it('delega el detalle y conserva el plan copiado, los valores nulos y el peso cero', async () => {
    const series = [
      Object.freeze({ numero: 1, peso: 0, repeticiones: 8 }),
      Object.freeze({ numero: 2, peso: null, repeticiones: null }),
    ];
    const seriesPlan = [
      Object.freeze({ numero: 1, repeticiones: 10 }),
      Object.freeze({ numero: 2, repeticiones: 9 }),
    ];
    Object.freeze(series);
    Object.freeze(seriesPlan);
    const ejercicios = [
      Object.freeze({
        ejercicioRutinaId: 41,
        ejercicioBancoId: 8,
        observacion: 'Controlar la bajada',
        plan: Object.freeze({ semana: 2, rir: null, series: seriesPlan }),
        series,
      }),
      Object.freeze({
        ejercicioRutinaId: 13,
        ejercicioBancoId: 5,
        observacion: null,
        plan: null,
        series: [],
      }),
    ];
    Object.freeze(ejercicios);
    const detalle: RegistroDetalleDto = Object.freeze({
      id: 9,
      alumnoId: 20,
      fecha: '2026-12-06',
      diaId: 3,
      observacionGeneral: null,
      ejercicios,
    });
    obtenerDetalle.mockResolvedValue(detalle);

    await expect(adaptador.obtenerDetalle(9)).resolves.toBe(detalle);
    expect(obtenerDetalle.mock.calls).toEqual([[9]]);
    expect(listarPorAlumno).not.toHaveBeenCalled();
  });

  it('devuelve null para un registro inexistente', async () => {
    obtenerDetalle.mockResolvedValue(null);

    await expect(adaptador.obtenerDetalle(99)).resolves.toBeNull();
  });

  it('propaga el error original del listado', async () => {
    const error = new Error('Falló la lectura del listado.');
    listarPorAlumno.mockRejectedValue(error);

    await expect(adaptador.listarPorAlumno(20)).rejects.toBe(error);
  });

  it('propaga el error original del detalle', async () => {
    const error = new Error('Falló la lectura del detalle.');
    obtenerDetalle.mockRejectedValue(error);

    await expect(adaptador.obtenerDetalle(9)).rejects.toBe(error);
  });
});
