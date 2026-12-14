import { Cuenta } from '../domain/cuenta';
import { HashService } from '../infrastructure/security/hash.service';
import { CrearCuentaFactory } from './crear-cuenta.factory';

describe('CrearCuentaFactory', () => {
  it('US-24: crea una cuenta de ALUMNO con el correo normalizado y la contraseña hasheada', async () => {
    const hashear = jest.fn().mockResolvedValue('$2b$10$hash-generado');
    const hashService = { hashear } as unknown as HashService;
    const factory = new CrearCuentaFactory(hashService);

    const cuenta = await factory.crear(
      {
        correo: '  Lucas.Medina@Demo.Test  ',
        contrasena: 'Prueba1234',
        dni: '90000002',
      },
      20,
    );

    expect(hashear).toHaveBeenCalledWith('Prueba1234');
    expect(cuenta).toBeInstanceOf(Cuenta);
    expect(cuenta.id).toBeNull();
    expect(cuenta.correo).toBe('lucas.medina@demo.test');
    expect(cuenta.contrasenaHash).toBe('$2b$10$hash-generado');
    expect(cuenta.rol).toBe('ALUMNO');
    expect(cuenta.alumnoId).toBe(20);
    expect(cuenta.entrenadorId).toBeNull();
  });

  it('US-24: normaliza el correo aunque llegue sin normalizar', async () => {
    const hashService = {
      hashear: jest.fn().mockResolvedValue('$2b$10$hash-generado'),
    } as unknown as HashService;
    const factory = new CrearCuentaFactory(hashService);

    const cuenta = await factory.crear(
      {
        correo: 'MAYUS@DEMO.TEST',
        contrasena: 'Prueba1234',
        dni: '90000002',
      },
      7,
    );

    expect(cuenta.correo).toBe('mayus@demo.test');
  });

  it('US-24: no guarda la contraseña en texto plano', async () => {
    const hashService = {
      hashear: jest.fn().mockResolvedValue('$2b$10$hash-generado'),
    } as unknown as HashService;
    const factory = new CrearCuentaFactory(hashService);

    const cuenta = await factory.crear(
      {
        correo: 'lucas.medina@demo.test',
        contrasena: 'Prueba1234',
        dni: '90000002',
      },
      20,
    );

    expect(cuenta.contrasenaHash).not.toBe('Prueba1234');
    expect(JSON.stringify(cuenta)).not.toContain('Prueba1234');
  });
});
