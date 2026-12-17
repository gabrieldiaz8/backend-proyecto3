import { JwtService } from '@nestjs/jwt';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_ALUMNO_NO_ENCONTRADO,
  ERROR_CORREO_YA_EN_USO,
  ERROR_DATOS_INVALIDOS,
  ERROR_DNI_YA_TIENE_CUENTA,
} from '../../../common/domain/mensajes-error';
import { Alumno } from '../../domain/alumno';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { Cuenta } from '../../domain/cuenta';
import { CuentaRepository } from '../../domain/cuenta.repository';
import { HashService } from '../../infrastructure/security/hash.service';
import { TokenService } from '../../infrastructure/security/token.service';
import { CrearCuentaFactory } from '../crear-cuenta.factory';
import { CrearCuentaUseCase } from './crear-cuenta.use-case';
import { CrearCuentaValidator } from '../crear-cuenta.validator';

const CONTRASENA = 'Prueba1234';
const HASH = '$2b$10$hash-generado';

class AlumnoRepositoryFalso extends AlumnoRepository {
  resultado: { alumno: Alumno; tieneCuenta: boolean } | null = null;
  dnisConsultados: string[] = [];

  buscarPorDni(dni: string) {
    this.dnisConsultados.push(dni);
    return Promise.resolve(this.resultado);
  }

  listarPorEntrenador(): Promise<never> {
    throw new Error('No implementado.');
  }

  existeDeEntrenador(): Promise<boolean> {
    throw new Error('No implementado.');
  }
}

class CuentaRepositoryFalso extends CuentaRepository {
  cuentaPorCorreo: Cuenta | null = null;
  correosConsultados: string[] = [];
  guardadas: Cuenta[] = [];
  idGenerado = 77;

  buscarPorCorreo(correo: string): Promise<Cuenta | null> {
    this.correosConsultados.push(correo);
    return Promise.resolve(this.cuentaPorCorreo);
  }

  guardar(cuenta: Cuenta): Promise<Cuenta> {
    this.guardadas.push(cuenta);
    return Promise.resolve(
      new Cuenta(
        this.idGenerado,
        cuenta.correo,
        cuenta.contrasenaHash,
        cuenta.rol,
        cuenta.entrenadorId,
        cuenta.alumnoId,
      ),
    );
  }
}

const crearEscenario = () => {
  const validator = new CrearCuentaValidator();
  const alumnoRepository = new AlumnoRepositoryFalso();
  const cuentaRepository = new CuentaRepositoryFalso();
  const hashear = jest.fn().mockResolvedValue(HASH);
  const hashService = { hashear } as unknown as HashService;
  const factory = new CrearCuentaFactory(hashService);
  const jwtService = new JwtService({
    secret: 'secreto-de-prueba',
    signOptions: { expiresIn: '1h' },
  });
  const tokenService = new TokenService(jwtService);
  const useCase = new CrearCuentaUseCase(
    validator,
    alumnoRepository,
    cuentaRepository,
    factory,
    tokenService,
  );

  return {
    alumnoRepository,
    cuentaRepository,
    hashear,
    jwtService,
    useCase,
  };
};

const alumnoValido = () => new Alumno(20, 'Lucas', 'Medina', '90000002', 10);

const entradaValida = () => ({
  email: '  LUCAS.MEDINA@DEMO.TEST  ',
  password: CONTRASENA,
  dni: '90000002',
});

const capturarError = async (
  promesa: Promise<unknown>,
): Promise<DomainError> => {
  try {
    await promesa;
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

describe('CrearCuentaUseCase', () => {
  it('US-24: crea la cuenta, firma el token y devuelve los datos del alumno', async () => {
    const { alumnoRepository, cuentaRepository, hashear, jwtService, useCase } =
      crearEscenario();
    alumnoRepository.resultado = { alumno: alumnoValido(), tieneCuenta: false };

    const resultado = await useCase.ejecutar(entradaValida());

    expect(alumnoRepository.dnisConsultados).toEqual(['90000002']);
    expect(cuentaRepository.correosConsultados).toEqual([
      'lucas.medina@demo.test',
    ]);
    expect(hashear).toHaveBeenCalledWith(CONTRASENA);
    expect(cuentaRepository.guardadas).toHaveLength(1);
    expect(cuentaRepository.guardadas[0]).toMatchObject({
      id: null,
      correo: 'lucas.medina@demo.test',
      contrasenaHash: HASH,
      rol: 'ALUMNO',
      entrenadorId: null,
      alumnoId: 20,
    });

    expect(resultado.rol).toBe('ALUMNO');
    expect(resultado.usuario).toEqual({
      id: 20,
      nombre: 'Lucas',
      apellido: 'Medina',
    });
    expect(jwtService.verify(resultado.token)).toMatchObject({
      sub: 77,
      rol: 'ALUMNO',
      usuario_id: 20,
    });
  });

  it('US-24: la respuesta no expone dni, contraseña ni hash', async () => {
    const { alumnoRepository, useCase } = crearEscenario();
    alumnoRepository.resultado = { alumno: alumnoValido(), tieneCuenta: false };

    const resultado = await useCase.ejecutar(entradaValida());

    expect(resultado).not.toHaveProperty('contrasenaHash');
    expect(resultado).not.toHaveProperty('correo');
    expect(resultado.usuario).not.toHaveProperty('dni');
    expect(JSON.stringify(resultado)).not.toContain(CONTRASENA);
    expect(JSON.stringify(resultado)).not.toContain(HASH);
    expect(JSON.stringify(resultado)).not.toContain('90000002');
  });

  it('US-24: rechaza formato inválido antes de consultar repositorios', async () => {
    const { alumnoRepository, cuentaRepository, hashear, useCase } =
      crearEscenario();

    const error = await capturarError(
      useCase.ejecutar({
        email: 'correo-invalido',
        password: CONTRASENA,
        dni: '90000002',
      }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DATOS_INVALIDOS);
    expect(alumnoRepository.dnisConsultados).toEqual([]);
    expect(cuentaRepository.correosConsultados).toEqual([]);
    expect(cuentaRepository.guardadas).toEqual([]);
    expect(hashear).not.toHaveBeenCalled();
  });

  it('US-24: rechaza un DNI que no corresponde a un alumno dado de alta', async () => {
    const { alumnoRepository, cuentaRepository, useCase } = crearEscenario();
    alumnoRepository.resultado = null;

    const error = await capturarError(useCase.ejecutar(entradaValida()));

    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_ALUMNO_NO_ENCONTRADO);
    expect(alumnoRepository.dnisConsultados).toEqual(['90000002']);
    expect(cuentaRepository.correosConsultados).toEqual([]);
    expect(cuentaRepository.guardadas).toEqual([]);
  });

  it('US-24: rechaza un DNI que ya tiene cuenta antes de consultar el correo', async () => {
    const { alumnoRepository, cuentaRepository, useCase } = crearEscenario();
    alumnoRepository.resultado = { alumno: alumnoValido(), tieneCuenta: true };

    const error = await capturarError(useCase.ejecutar(entradaValida()));

    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DNI_YA_TIENE_CUENTA);
    expect(cuentaRepository.correosConsultados).toEqual([]);
    expect(cuentaRepository.guardadas).toEqual([]);
  });

  it('US-24: rechaza un correo ya en uso con el correo normalizado', async () => {
    const { alumnoRepository, cuentaRepository, hashear, useCase } =
      crearEscenario();
    alumnoRepository.resultado = { alumno: alumnoValido(), tieneCuenta: false };
    cuentaRepository.cuentaPorCorreo = new Cuenta(
      55,
      'lucas.medina@demo.test',
      HASH,
      'ALUMNO',
      null,
      99,
    );

    const error = await capturarError(useCase.ejecutar(entradaValida()));

    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_CORREO_YA_EN_USO);
    expect(cuentaRepository.correosConsultados).toEqual([
      'lucas.medina@demo.test',
    ]);
    expect(hashear).not.toHaveBeenCalled();
    expect(cuentaRepository.guardadas).toEqual([]);
  });
});
