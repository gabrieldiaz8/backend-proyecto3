import { JwtService } from '@nestjs/jwt';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_CREDENCIALES_INVALIDAS } from '../../../common/domain/mensajes-error';
import {
  DatosUsuarioLogin,
  LoginRepository,
} from '../../domain/login.repository';
import { HashService } from '../../infrastructure/security/hash.service';
import { TokenService } from '../../infrastructure/security/token.service';
import { LoginUseCase } from './login.use-case';

const CONTRASENA = 'Prueba1234';
const SECRETO = 'secreto-de-prueba';

let hashPrueba: string;

beforeAll(async () => {
  hashPrueba = await new HashService().hashear(CONTRASENA);
});

afterEach(() => {
  jest.restoreAllMocks();
});

class LoginRepositoryFalso extends LoginRepository {
  datos: DatosUsuarioLogin | null = null;
  correosConsultados: string[] = [];

  buscarDatosUsuarioPorCorreo(
    correo: string,
  ): Promise<DatosUsuarioLogin | null> {
    this.correosConsultados.push(correo);
    return Promise.resolve(this.datos);
  }
}

const crearEscenario = () => {
  const repositorio = new LoginRepositoryFalso();
  const hashService = new HashService();
  const jwtService = new JwtService({
    secret: SECRETO,
    signOptions: { expiresIn: '1h' },
  });
  const tokenService = new TokenService(jwtService);
  const useCase = new LoginUseCase(repositorio, hashService, tokenService);

  return { repositorio, hashService, jwtService, useCase };
};

const datosEntrenador = (): DatosUsuarioLogin => ({
  cuentaId: 1,
  contrasenaHash: hashPrueba,
  rol: 'ENTRENADOR',
  usuarioId: 10,
  nombre: 'Marta',
  apellido: 'Ferreyra',
});

const datosAlumno = (): DatosUsuarioLogin => ({
  cuentaId: 2,
  contrasenaHash: hashPrueba,
  rol: 'ALUMNO',
  usuarioId: 20,
  nombre: 'Lucas',
  apellido: 'Medina',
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

describe('LoginUseCase', () => {
  it('loguea a un ENTRENADOR, normaliza el correo y firma el token correcto', async () => {
    const { repositorio, jwtService, useCase } = crearEscenario();
    repositorio.datos = datosEntrenador();

    const resultado = await useCase.ejecutar({
      email: '  MARTA.FERREYRA@DEMO.TEST  ',
      password: CONTRASENA,
    });

    expect(repositorio.correosConsultados).toEqual([
      'marta.ferreyra@demo.test',
    ]);
    expect(resultado.rol).toBe('ENTRENADOR');
    expect(resultado.usuario).toEqual({
      id: 10,
      nombre: 'Marta',
      apellido: 'Ferreyra',
    });
    expect(jwtService.verify(resultado.token)).toMatchObject({
      sub: 1,
      rol: 'ENTRENADOR',
      usuario_id: 10,
    });
  });

  it('loguea a un ALUMNO y firma el token con su usuario_id', async () => {
    const { repositorio, jwtService, useCase } = crearEscenario();
    repositorio.datos = datosAlumno();

    const resultado = await useCase.ejecutar({
      email: 'lucas.medina@demo.test',
      password: CONTRASENA,
    });

    expect(resultado.rol).toBe('ALUMNO');
    expect(resultado.usuario).toEqual({
      id: 20,
      nombre: 'Lucas',
      apellido: 'Medina',
    });
    expect(jwtService.verify(resultado.token)).toMatchObject({
      sub: 2,
      rol: 'ALUMNO',
      usuario_id: 20,
    });
  });

  it('no devuelve el hash, el DNI ni el correo en la respuesta', async () => {
    const { repositorio, useCase } = crearEscenario();
    repositorio.datos = datosEntrenador();

    const resultado = await useCase.ejecutar({
      email: 'marta.ferreyra@demo.test',
      password: CONTRASENA,
    });

    expect(resultado).not.toHaveProperty('contrasenaHash');
    expect(resultado).not.toHaveProperty('correo');
    expect(resultado.usuario).not.toHaveProperty('dni');
    expect(JSON.stringify(resultado)).not.toContain(hashPrueba);
  });

  it('rechaza un correo inexistente con 401 y compara igual contra un hash válido', async () => {
    const { repositorio, hashService, useCase } = crearEscenario();
    repositorio.datos = null;
    const comparar = jest.spyOn(hashService, 'comparar');

    const error = await capturarError(
      useCase.ejecutar({
        email: 'no.existe@demo.test',
        password: CONTRASENA,
      }),
    );

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('NO_AUTENTICADO');
    expect(error.message).toBe(ERROR_CREDENCIALES_INVALIDAS);
    expect(comparar).toHaveBeenCalledTimes(1);
    expect(comparar).toHaveBeenCalledWith(
      CONTRASENA,
      expect.stringMatching(/^\$2[aby]\$/),
    );
  });

  it('rechaza una contraseña incorrecta con el mismo mensaje que un correo inexistente', async () => {
    const { repositorio, useCase } = crearEscenario();
    repositorio.datos = datosEntrenador();

    const error = await capturarError(
      useCase.ejecutar({
        email: 'marta.ferreyra@demo.test',
        password: 'Otra1234',
      }),
    );

    expect(error.tipo).toBe('NO_AUTENTICADO');
    expect(error.message).toBe(ERROR_CREDENCIALES_INVALIDAS);
  });

  it.each([
    ['sin email', { password: CONTRASENA }],
    ['sin password', { email: 'marta.ferreyra@demo.test' }],
    ['email numérico', { email: 123, password: CONTRASENA }],
    ['password objeto', { email: 'marta.ferreyra@demo.test', password: {} }],
    ['email array', { email: [], password: CONTRASENA }],
    ['password array', { email: 'marta.ferreyra@demo.test', password: [] }],
  ])('rechaza %s con 401', async (_caso, entrada) => {
    const { useCase } = crearEscenario();

    const error = await capturarError(useCase.ejecutar(entrada));

    expect(error.tipo).toBe('NO_AUTENTICADO');
    expect(error.message).toBe(ERROR_CREDENCIALES_INVALIDAS);
  });

  it.each([
    ['cuerpo vacío', {}],
    ['email vacío', { email: '', password: CONTRASENA }],
    ['email solo con espacios', { email: '   ', password: CONTRASENA }],
    ['password vacía', { email: 'marta.ferreyra@demo.test', password: '' }],
  ])('rechaza %s con 401', async (_caso, entrada) => {
    const { repositorio, useCase } = crearEscenario();
    repositorio.datos = datosEntrenador();

    const error = await capturarError(useCase.ejecutar(entrada));

    expect(error.tipo).toBe('NO_AUTENTICADO');
    expect(error.message).toBe(ERROR_CREDENCIALES_INVALIDAS);
  });

  it('genera el hash falso una sola vez y lo reutiliza', async () => {
    const { repositorio, hashService, useCase } = crearEscenario();
    repositorio.datos = null;
    const hashear = jest.spyOn(hashService, 'hashear');

    await capturarError(
      useCase.ejecutar({
        email: 'uno@demo.test',
        password: CONTRASENA,
      }),
    );
    await capturarError(
      useCase.ejecutar({
        email: 'dos@demo.test',
        password: CONTRASENA,
      }),
    );

    expect(hashear).toHaveBeenCalledTimes(1);
  });
});
