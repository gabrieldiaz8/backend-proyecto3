import { Cuenta, RolCuenta } from './cuenta';

const CORREO = 'lucas.medina@demo.test';
const HASH = '$2b$10$hash-de-prueba-no-real';

const capturarError = (crear: () => Cuenta): Error => {
  try {
    crear();
  } catch (error) {
    return error as Error;
  }

  throw new Error('Se esperaba un error.');
};

describe('Cuenta', () => {
  it('US-24: crea una cuenta de ALUMNO vinculada solo al alumno', () => {
    const cuenta = new Cuenta(null, CORREO, HASH, 'ALUMNO', null, 20);

    expect(cuenta.rol).toBe('ALUMNO');
    expect(cuenta.alumnoId).toBe(20);
    expect(cuenta.entrenadorId).toBeNull();
  });

  it('US-24: crea una cuenta de ENTRENADOR vinculada solo al entrenador', () => {
    const cuenta = new Cuenta(1, CORREO, HASH, 'ENTRENADOR', 10, null);

    expect(cuenta.rol).toBe('ENTRENADOR');
    expect(cuenta.entrenadorId).toBe(10);
    expect(cuenta.alumnoId).toBeNull();
  });

  it('US-24: rechaza una cuenta de ALUMNO sin alumno vinculado', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'ALUMNO', null, null),
    );

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(
      'Cuenta inválida: el rol no coincide con el vínculo.',
    );
  });

  it('US-24: rechaza una cuenta de ALUMNO vinculada a un entrenador', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'ALUMNO', 10, null),
    );

    expect(error).toBeInstanceOf(Error);
  });

  it('US-24: rechaza una cuenta de ENTRENADOR sin entrenador vinculado', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'ENTRENADOR', null, null),
    );

    expect(error).toBeInstanceOf(Error);
  });

  it('US-24: rechaza una cuenta de ENTRENADOR vinculada a un alumno', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'ENTRENADOR', 10, 20),
    );

    expect(error).toBeInstanceOf(Error);
  });

  it('US-24: rechaza un rol que no es de cuenta', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'OTRO' as RolCuenta, 10, null),
    );

    expect(error).toBeInstanceOf(Error);
  });

  it('US-24: el error interno no incluye el correo ni el hash', () => {
    const error = capturarError(
      () => new Cuenta(null, CORREO, HASH, 'ALUMNO', null, null),
    );

    expect(error.message).not.toContain(CORREO);
    expect(error.message).not.toContain(HASH);
  });
});
