import { Controller, Get, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { ERROR_CREDENCIALES_INVALIDAS } from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../../src/modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../../src/modules/identidad/infrastructure/security/hash.service';
import { UsuarioAutenticado } from '../../src/modules/identidad/presentation/decorators/usuario-autenticado.decorator';

jest.setTimeout(30000);

const CONTRASENA = 'Prueba1234';
const SUFIJO = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;
const CORREO_ENTRENADOR = `e2e-${SUFIJO}-entrenador@demo.test`;
const CORREO_ALUMNO = `e2e-${SUFIJO}-alumno@demo.test`;
const CORREO_INCOHERENTE = `e2e-${SUFIJO}-incoherente@demo.test`;
const CORREO_INEXISTENTE = `e2e-${SUFIJO}-inexistente@demo.test`;
const DNI_ALUMNO = `e2e-${Math.floor(Math.random() * 10000)
  .toString()
  .padStart(4, '0')}`;

const NOMBRE_ENTRENADOR = 'E2E';
const APELLIDO_ENTRENADOR = 'Entrenador';
const NOMBRE_ALUMNO = 'E2E';
const APELLIDO_ALUMNO = 'Alumno';

type CuerpoLogin = {
  token: string;
  rol: 'ENTRENADOR' | 'ALUMNO';
  usuario: {
    id: number;
    nombre: string;
    apellido: string;
  };
};

type CuerpoError = { error: string };

const leerCuerpoLogin = (respuesta: { body: unknown }): CuerpoLogin =>
  respuesta.body as CuerpoLogin;

const leerCuerpoError = (respuesta: { body: unknown }): CuerpoError =>
  respuesta.body as CuerpoError;

@Controller('pruebas-auth')
class PruebasAuthController {
  @Get('usuario')
  usuario(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
  ): UsuarioAutenticado {
    return usuario;
  }
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let idEntrenador: number | undefined;
  let idAlumno: number | undefined;
  let idCuentaEntrenador: number | undefined;
  let idCuentaAlumno: number | undefined;
  let hashContrasena: string;

  const login = (cuerpo: unknown) =>
    request(app.getHttpServer())
      .post('/api/auth/login')
      .send(cuerpo as object);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PruebasAuthController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    hashContrasena = await app.get(HashService).hashear(CONTRASENA);

    const repositorioEntrenador = dataSource.getRepository(Entrenador);
    const repositorioAlumno = dataSource.getRepository(Alumno);
    const repositorioCuenta = dataSource.getRepository(Cuenta);

    const entrenador = await repositorioEntrenador.save(
      repositorioEntrenador.create({
        nombre: NOMBRE_ENTRENADOR,
        apellido: APELLIDO_ENTRENADOR,
      }),
    );
    idEntrenador = entrenador.id;

    const alumno = await repositorioAlumno.save(
      repositorioAlumno.create({
        nombre: NOMBRE_ALUMNO,
        apellido: APELLIDO_ALUMNO,
        dni: DNI_ALUMNO,
        entrenador,
      }),
    );
    idAlumno = alumno.id;

    const cuentaEntrenador = await repositorioCuenta.save(
      repositorioCuenta.create({
        correo: CORREO_ENTRENADOR,
        contrasenaHash: hashContrasena,
        rol: 'ENTRENADOR',
        entrenador,
        alumno: null,
      }),
    );
    idCuentaEntrenador = cuentaEntrenador.id;

    const cuentaAlumno = await repositorioCuenta.save(
      repositorioCuenta.create({
        correo: CORREO_ALUMNO,
        contrasenaHash: hashContrasena,
        rol: 'ALUMNO',
        entrenador: null,
        alumno,
      }),
    );
    idCuentaAlumno = cuentaAlumno.id;

    await repositorioCuenta.save(
      repositorioCuenta.create({
        correo: CORREO_INCOHERENTE,
        contrasenaHash: hashContrasena,
        rol: 'ALUMNO',
        entrenador,
        alumno: null,
      }),
    );
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        const repositorioCuenta = dataSource.getRepository(Cuenta);

        await repositorioCuenta.delete({
          correo: In([CORREO_ENTRENADOR, CORREO_ALUMNO, CORREO_INCOHERENTE]),
        });

        if (idAlumno !== undefined) {
          await dataSource.getRepository(Alumno).delete({ id: idAlumno });
        }

        if (idEntrenador !== undefined) {
          await dataSource
            .getRepository(Entrenador)
            .delete({ id: idEntrenador });
        }
      }
    } finally {
      await app?.close();
    }
  });

  it('login de ENTRENADOR responde 200 con sus datos y el token correcto', async () => {
    const respuesta = await login({
      email: CORREO_ENTRENADOR,
      password: CONTRASENA,
    }).expect(200);
    const cuerpo = leerCuerpoLogin(respuesta);

    expect(Object.keys(cuerpo).sort()).toEqual(['rol', 'token', 'usuario']);
    expect(cuerpo.rol).toBe('ENTRENADOR');
    expect(cuerpo.usuario).toEqual({
      id: idEntrenador,
      nombre: NOMBRE_ENTRENADOR,
      apellido: APELLIDO_ENTRENADOR,
    });
    expect(Object.keys(cuerpo.usuario).sort()).toEqual([
      'apellido',
      'id',
      'nombre',
    ]);

    const serializado = JSON.stringify(cuerpo);
    expect(serializado).not.toContain(hashContrasena);
    expect(serializado).not.toContain(DNI_ALUMNO);
    expect(serializado).not.toContain(CORREO_ENTRENADOR);
    expect(cuerpo).not.toHaveProperty('contrasenaHash');
    expect(cuerpo.usuario).not.toHaveProperty('dni');
    expect(cuerpo.usuario).not.toHaveProperty('correo');

    const payload = app
      .get(JwtService)
      .verify<Record<string, unknown>>(cuerpo.token);
    expect(payload).toMatchObject({
      sub: idCuentaEntrenador,
      rol: 'ENTRENADOR',
      usuario_id: idEntrenador,
    });
  });

  it('login de ALUMNO responde 200 con el id del alumno y el token correcto', async () => {
    const respuesta = await login({
      email: CORREO_ALUMNO,
      password: CONTRASENA,
    }).expect(200);
    const cuerpo = leerCuerpoLogin(respuesta);

    expect(cuerpo.rol).toBe('ALUMNO');
    expect(cuerpo.usuario).toEqual({
      id: idAlumno,
      nombre: NOMBRE_ALUMNO,
      apellido: APELLIDO_ALUMNO,
    });

    const serializado = JSON.stringify(cuerpo);
    expect(serializado).not.toContain(hashContrasena);
    expect(serializado).not.toContain(DNI_ALUMNO);
    expect(serializado).not.toContain(CORREO_ALUMNO);

    const payload = app
      .get(JwtService)
      .verify<Record<string, unknown>>(cuerpo.token);
    expect(payload).toMatchObject({
      sub: idCuentaAlumno,
      rol: 'ALUMNO',
      usuario_id: idAlumno,
    });
  });

  it('acepta el correo en mayúsculas y con espacios', async () => {
    const respuesta = await login({
      email: `  ${CORREO_ENTRENADOR.toUpperCase()}  `,
      password: CONTRASENA,
    }).expect(200);
    const cuerpo = leerCuerpoLogin(respuesta);

    expect(cuerpo.usuario.id).toBe(idEntrenador);
  });

  it('correo inexistente responde 401 con el mensaje del contrato', async () => {
    await login({
      email: CORREO_INEXISTENTE,
      password: CONTRASENA,
    })
      .expect(401)
      .expect({ error: ERROR_CREDENCIALES_INVALIDAS });
  });

  it('contraseña incorrecta responde 401 con el mismo cuerpo exacto', async () => {
    const inexistente = await login({
      email: CORREO_INEXISTENTE,
      password: CONTRASENA,
    }).expect(401);
    const cuerpoInexistente = leerCuerpoError(inexistente);

    const incorrecta = await login({
      email: CORREO_ENTRENADOR,
      password: 'Incorrecta1234',
    }).expect(401);
    const cuerpoIncorrecta = leerCuerpoError(incorrecta);

    expect(cuerpoIncorrecta).toEqual(cuerpoInexistente);
    expect(cuerpoIncorrecta).toEqual({
      error: ERROR_CREDENCIALES_INVALIDAS,
    });
  });

  it('rechaza claves correo/contrasena en lugar de email/password', async () => {
    await login({
      correo: CORREO_ENTRENADOR,
      contrasena: CONTRASENA,
    })
      .expect(401)
      .expect({ error: ERROR_CREDENCIALES_INVALIDAS });
  });

  it.each([
    ['cuerpo vacío', {}],
    ['email array', { email: [], password: CONTRASENA }],
    ['password array', { email: CORREO_ENTRENADOR, password: [] }],
    ['email objeto', { email: {}, password: CONTRASENA }],
    ['password objeto', { email: CORREO_ENTRENADOR, password: {} }],
    ['email número', { email: 123, password: CONTRASENA }],
    ['password número', { email: CORREO_ENTRENADOR, password: 123 }],
  ])('%s responde 401 y nunca 500', async (_caso, cuerpo) => {
    await login(cuerpo)
      .expect(401)
      .expect({ error: ERROR_CREDENCIALES_INVALIDAS });
  });

  it('una cuenta incoherente se trata como inexistente y responde 401', async () => {
    await login({
      email: CORREO_INCOHERENTE,
      password: CONTRASENA,
    })
      .expect(401)
      .expect({ error: ERROR_CREDENCIALES_INVALIDAS });
  });

  it('el token del ENTRENADOR sirve en una ruta protegida', async () => {
    const loginEntrenador = await login({
      email: CORREO_ENTRENADOR,
      password: CONTRASENA,
    }).expect(200);
    const cuerpoLogin = leerCuerpoLogin(loginEntrenador);

    const respuesta = await request(app.getHttpServer())
      .get('/api/pruebas-auth/usuario')
      .set('Authorization', `Bearer ${cuerpoLogin.token}`)
      .expect(200);
    const cuerpo = respuesta.body as UsuarioAutenticado;

    expect(cuerpo).toEqual({
      cuentaId: idCuentaEntrenador,
      rol: 'ENTRENADOR',
      entrenadorId: idEntrenador,
    });
  });

  it('el token del ALUMNO sirve en una ruta protegida', async () => {
    const loginAlumno = await login({
      email: CORREO_ALUMNO,
      password: CONTRASENA,
    }).expect(200);
    const cuerpoLogin = leerCuerpoLogin(loginAlumno);

    const respuesta = await request(app.getHttpServer())
      .get('/api/pruebas-auth/usuario')
      .set('Authorization', `Bearer ${cuerpoLogin.token}`)
      .expect(200);
    const cuerpo = respuesta.body as UsuarioAutenticado;

    expect(cuerpo).toEqual({
      cuentaId: idCuentaAlumno,
      rol: 'ALUMNO',
      alumnoId: idAlumno,
    });
  });
});
