import { DomainError } from '../../common/domain/domain.error';
import { ERROR_DATOS_INVALIDOS } from '../../common/domain/mensajes-error';
import { CrearCuentaValidator } from './crear-cuenta.validator';

const capturarError = (ejecutar: () => unknown): DomainError => {
  try {
    ejecutar();
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

const ENTRADA_VALIDA = {
  email: 'lucas.medina@demo.test',
  password: 'Prueba1234',
  dni: '90000002',
};

describe('CrearCuentaValidator', () => {
  const validator = new CrearCuentaValidator();

  it('US-24: acepta correo, contraseña y DNI válidos y normaliza el correo', () => {
    const datos = validator.validar({
      email: '  Lucas.Medina@Demo.Test  ',
      password: 'Prueba1234',
      dni: '90000002',
    });

    expect(datos).toEqual({
      correo: 'lucas.medina@demo.test',
      contrasena: 'Prueba1234',
      dni: '90000002',
    });
  });

  it.each([
    ['7 dígitos', '1234567'],
    ['8 dígitos', '12345678'],
  ])('US-24: acepta un DNI de %s', (_caso, dni) => {
    expect(validator.validar({ ...ENTRADA_VALIDA, dni }).dni).toBe(dni);
  });

  it.each([
    ['6 dígitos', '123456'],
    ['9 dígitos', '123456789'],
    ['con espacios al inicio', ' 12345678'],
    ['con espacios al final', '12345678 '],
    ['con espacios internos', '1234 5678'],
    ['con letras', '1234abcd'],
    ['vacío', ''],
  ])('US-24: rechaza un DNI %s', (_caso, dni) => {
    const error = capturarError(() =>
      validator.validar({ ...ENTRADA_VALIDA, dni }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });

  it('US-24: rechaza un DNI numérico (no string)', () => {
    const error = capturarError(() =>
      validator.validar({ ...ENTRADA_VALIDA, dni: 12345678 }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });

  it.each([
    ['sin arroba', 'lucas.medina'],
    ['sin dominio', 'lucas@'],
    ['sin punto en el dominio', 'lucas@demo'],
    ['con espacio interno', 'lucas medina@demo.test'],
    ['vacío', ''],
  ])('US-24: rechaza un correo %s', (_caso, email) => {
    const error = capturarError(() =>
      validator.validar({ ...ENTRADA_VALIDA, email }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });

  it('US-24: rechaza un correo de más de 254 caracteres', () => {
    const correoDe254 = `${'a'.repeat(244)}@demo.test`;
    const correoDe255 = `${'a'.repeat(245)}@demo.test`;

    expect(
      validator.validar({ ...ENTRADA_VALIDA, email: correoDe254 }).correo,
    ).toBe(correoDe254);

    const error = capturarError(() =>
      validator.validar({ ...ENTRADA_VALIDA, email: correoDe255 }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });

  it.each([
    ['7 caracteres', 'Corta12'],
    ['vacía', ''],
  ])('US-24: rechaza una contraseña de %s', (_caso, password) => {
    const error = capturarError(() =>
      validator.validar({ ...ENTRADA_VALIDA, password }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });

  it('US-24: acepta una contraseña de exactamente 8 caracteres', () => {
    expect(
      validator.validar({ ...ENTRADA_VALIDA, password: 'Prueba12' }).contrasena,
    ).toBe('Prueba12');
  });

  it.each([
    ['sin email', { password: 'Prueba1234', dni: '90000002' }],
    ['sin password', { email: 'lucas.medina@demo.test', dni: '90000002' }],
    ['sin dni', { email: 'lucas.medina@demo.test', password: 'Prueba1234' }],
    ['email numérico', { email: 123, password: 'Prueba1234', dni: '90000002' }],
    [
      'password objeto',
      { email: 'lucas.medina@demo.test', password: {}, dni: '90000002' },
    ],
    [
      'dni array',
      { email: 'lucas.medina@demo.test', password: 'Prueba1234', dni: [] },
    ],
  ])('US-24: rechaza una entrada %s', (_caso, entrada) => {
    const error = capturarError(() => validator.validar(entrada));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
  });
});
