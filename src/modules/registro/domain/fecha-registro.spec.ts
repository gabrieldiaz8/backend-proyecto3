import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { FechaRegistroInvalida } from './errors/registro.errors';
import { FechaRegistro } from './fecha-registro';

const HOY = '2024-03-01';

describe('FechaRegistro', () => {
  it.each([HOY, '2024-02-28', '2024-02-29', '2000-02-29'])(
    'conserva la fecha %s',
    (fecha) => {
      expect(FechaRegistro.crear(fecha, HOY).valor).toBe(fecha);
    },
  );

  it('rechaza una fecha futura con el mensaje de RN-13', () => {
    expect(() => FechaRegistro.crear('2024-03-02', HOY)).toThrow(
      new FechaRegistroInvalida(
        'No se puede registrar un entrenamiento con fecha futura.',
      ),
    );
  });

  it.each([
    '01/03/2024',
    '2024-3-01',
    '2024-03-01T00:00:00Z',
    '2024-03-01\n',
    '2024-02-30',
    '2023-02-29',
    '1900-02-29',
    '2024-13-01',
    null,
  ])('rechaza una fecha inválida (%s)', (fecha) => {
    expect(() => FechaRegistro.crear(fecha, HOY)).toThrow(
      new FechaRegistroInvalida(ERROR_VALIDACION_POR_DEFECTO),
    );
  });
});
