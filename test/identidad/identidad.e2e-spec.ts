import { Controller, Get, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Public } from '../../src/modules/identidad/presentation/decorators/public.decorator';
import { Roles } from '../../src/modules/identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../src/modules/identidad/presentation/decorators/usuario-autenticado.decorator';
import {
  leerOpcionesJwt,
  PayloadToken,
  TokenService,
} from '../../src/modules/identidad/infrastructure/security/token.service';

jest.setTimeout(30000);

const PAYLOAD_ENTRENADOR: PayloadToken = {
  sub: 1,
  rol: 'ENTRENADOR',
  usuario_id: 10,
};
const PAYLOAD_ALUMNO: PayloadToken = {
  sub: 2,
  rol: 'ALUMNO',
  usuario_id: 20,
};

@Controller('pruebas-auth')
class PruebasAuthController {
  @Public()
  @Get('publica')
  publica(): { ok: boolean } {
    return { ok: true };
  }

  @Get('sin-decoradores')
  sinDecoradores(): { ok: boolean } {
    return { ok: true };
  }

  @Roles('ENTRENADOR')
  @Get('entrenador')
  entrenador(): { ok: boolean } {
    return { ok: true };
  }

  @Roles('ALUMNO')
  @Get('alumno')
  alumno(): { ok: boolean } {
    return { ok: true };
  }

  @Get('usuario')
  usuario(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
  ): UsuarioAutenticado {
    return usuario;
  }
}

describe('Identidad (e2e)', () => {
  let app: INestApplication<App>;
  let tokenEntrenador: string;
  let tokenAlumno: string;
  let tokenManipulado: string;
  let tokenVencido: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PruebasAuthController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    const tokenService = app.get(TokenService);
    tokenEntrenador = tokenService.firmar(PAYLOAD_ENTRENADOR);
    tokenAlumno = tokenService.firmar(PAYLOAD_ALUMNO);
    tokenManipulado = `${tokenEntrenador.slice(0, -1)}${
      tokenEntrenador.endsWith('a') ? 'b' : 'a'
    }`;

    const configService = app.get(ConfigService);
    const secreto = configService.get<string>('JWT_SECRET');
    if (!secreto) {
      throw new Error('Falta JWT_SECRET en el entorno de prueba.');
    }

    const jwtVencido = new JwtService({
      secret: secreto,
      signOptions: { expiresIn: -1 },
    });
    tokenVencido = new TokenService(jwtVencido).firmar(PAYLOAD_ENTRENADOR);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/pruebas-auth/publica sin token responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/publica')
      .expect(200)
      .expect({ ok: true });
  });

  it('sin decoradores y sin token responde 401', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/sin-decoradores')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('sin decoradores y con token válido responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/sin-decoradores')
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(200)
      .expect({ ok: true });
  });

  it('@Roles(ENTRENADOR) sin token responde 401', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/entrenador')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('@Roles(ENTRENADOR) con token de ALUMNO responde 403', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/entrenador')
      .set('Authorization', `Bearer ${tokenAlumno}`)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it('@Roles(ENTRENADOR) con token de ENTRENADOR responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/entrenador')
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(200)
      .expect({ ok: true });
  });

  it('@Roles(ALUMNO) con token de ALUMNO responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/alumno')
      .set('Authorization', `Bearer ${tokenAlumno}`)
      .expect(200)
      .expect({ ok: true });
  });

  it('@Roles(ALUMNO) con token de ENTRENADOR responde 403', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/alumno')
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it('un token manipulado responde 401', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/sin-decoradores')
      .set('Authorization', `Bearer ${tokenManipulado}`)
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('un token vencido responde 401', () => {
    return request(app.getHttpServer())
      .get('/api/pruebas-auth/sin-decoradores')
      .set('Authorization', `Bearer ${tokenVencido}`)
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('el usuario de ENTRENADOR trae entrenadorId y no alumnoId', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api/pruebas-auth/usuario')
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(200);

    expect(respuesta.body).toEqual({
      cuentaId: 1,
      rol: 'ENTRENADOR',
      entrenadorId: 10,
    });
    expect(respuesta.body).not.toHaveProperty('alumnoId');
  });

  it('el usuario de ALUMNO trae alumnoId y no entrenadorId', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api/pruebas-auth/usuario')
      .set('Authorization', `Bearer ${tokenAlumno}`)
      .expect(200);

    expect(respuesta.body).toEqual({
      cuentaId: 2,
      rol: 'ALUMNO',
      alumnoId: 20,
    });
    expect(respuesta.body).not.toHaveProperty('entrenadorId');
  });

  it('GET /api sigue respondiendo sin token', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('Hello World!');
  });

  it('sin JWT_SECRET, leerOpcionesJwt corta el arranque', () => {
    expect(() => leerOpcionesJwt(() => undefined)).toThrow(
      'Falta la variable de entorno JWT_SECRET.',
    );
  });
});
