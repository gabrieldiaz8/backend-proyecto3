import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SESION_REQUERIDA } from '../../../common/domain/mensajes-error';
import {
  PayloadToken,
  TokenService,
} from '../../infrastructure/security/token.service';
import { Public } from '../decorators/public.decorator';
import {
  CLAVE_USUARIO_AUTENTICADO,
  UsuarioAutenticado,
} from '../decorators/usuario-autenticado.decorator';
import { TokenGuard } from './token.guard';

const SECRETO = 'secreto-de-prueba';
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

const crearTokenService = (
  expiresIn: JwtSignOptions['expiresIn'] = '1h',
): TokenService =>
  new TokenService(
    new JwtService({
      secret: SECRETO,
      signOptions: { expiresIn },
    }),
  );

type RequestPrueba = {
  headers: Record<string, string | string[] | undefined>;
  [CLAVE_USUARIO_AUTENTICADO]?: UsuarioAutenticado;
};

interface OpcionesContexto {
  authorization?: string;
  handler?: () => void;
  clase?: new () => object;
  request?: RequestPrueba;
}

const crearContexto = ({
  authorization,
  handler,
  clase,
  request,
}: OpcionesContexto = {}): ExecutionContext => {
  const req = request ?? { headers: {} };

  if (authorization !== undefined) {
    req.headers.authorization = authorization;
  }

  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler ?? (() => undefined),
    getClass: () => clase ?? class ControladorPrueba {},
  } as unknown as ExecutionContext;
};

class ControladorPublico {
  @Public()
  ruta(this: void) {}
}

@Public()
class ControladorPublicoEnClase {
  ruta(this: void) {}
}

class ControladorPrivado {
  ruta(this: void) {}
}

const crearGuard = (): TokenGuard =>
  new TokenGuard(new Reflector(), crearTokenService());

describe('TokenGuard', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('deja pasar una ruta pública sin token y sin tocar el request', () => {
    const guard = crearGuard();
    const usuario: UsuarioAutenticado = {
      cuentaId: 99,
      rol: 'ALUMNO',
      alumnoId: 99,
    };
    const request: RequestPrueba = {
      headers: {},
      [CLAVE_USUARIO_AUTENTICADO]: usuario,
    };
    const contexto = crearContexto({
      handler: ControladorPublico.prototype.ruta,
      request,
    });

    expect(guard.canActivate(contexto)).toBe(true);
    expect(request[CLAVE_USUARIO_AUTENTICADO]).toEqual(usuario);
  });

  it('deja pasar una ruta con @Public() a nivel de clase', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      clase: ControladorPublicoEnClase,
      handler: ControladorPublicoEnClase.prototype.ruta,
    });

    expect(guard.canActivate(contexto)).toBe(true);
  });

  it.each([
    ['sin encabezado', undefined],
    ['con esquema Basic', 'Basic token'],
    ['con Bearer sin token', 'Bearer'],
    ['con más de dos partes', 'Bearer token extra'],
  ])('rechaza %s', (_caso, authorization) => {
    const guard = crearGuard();
    const contexto = crearContexto({
      authorization,
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
    });

    expect(() => guard.canActivate(contexto)).toThrow(DomainError);
    expect(() => guard.canActivate(contexto)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('propaga el error de un token inválido', () => {
    const guard = crearGuard();
    const contexto = crearContexto({
      authorization: 'Bearer token-invalido',
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
    });

    expect(() => guard.canActivate(contexto)).toThrow(DomainError);
    expect(() => guard.canActivate(contexto)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('propaga el error de un token vencido', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));

    const servicio = crearTokenService('1s');
    const token = servicio.firmar(PAYLOAD_ENTRENADOR);
    jest.advanceTimersByTime(2000);

    const guard = new TokenGuard(new Reflector(), servicio);
    const contexto = crearContexto({
      authorization: `Bearer ${token}`,
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
    });

    expect(() => guard.canActivate(contexto)).toThrow(DomainError);
    expect(() => guard.canActivate(contexto)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('carga entrenadorId para un token ENTRENADOR', () => {
    const servicio = crearTokenService();
    const token = servicio.firmar(PAYLOAD_ENTRENADOR);
    const guard = new TokenGuard(new Reflector(), servicio);
    const request: RequestPrueba = { headers: {} };
    const contexto = crearContexto({
      authorization: `bEaReR ${token}`,
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
      request,
    });

    expect(guard.canActivate(contexto)).toBe(true);
    expect(request[CLAVE_USUARIO_AUTENTICADO]).toEqual({
      cuentaId: 1,
      rol: 'ENTRENADOR',
      entrenadorId: 10,
    });
    expect(request[CLAVE_USUARIO_AUTENTICADO]).not.toHaveProperty('alumnoId');
  });

  it('carga alumnoId para un token ALUMNO', () => {
    const servicio = crearTokenService();
    const token = servicio.firmar(PAYLOAD_ALUMNO);
    const guard = new TokenGuard(new Reflector(), servicio);
    const request: RequestPrueba = { headers: {} };
    const contexto = crearContexto({
      authorization: `Bearer ${token}`,
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
      request,
    });

    expect(guard.canActivate(contexto)).toBe(true);
    expect(request[CLAVE_USUARIO_AUTENTICADO]).toEqual({
      cuentaId: 2,
      rol: 'ALUMNO',
      alumnoId: 20,
    });
    expect(request[CLAVE_USUARIO_AUTENTICADO]).not.toHaveProperty(
      'entrenadorId',
    );
  });

  it('no deja usuario cargado en el request si falla', () => {
    const guard = crearGuard();
    const request: RequestPrueba = {
      headers: { authorization: 'Bearer token-invalido' },
      [CLAVE_USUARIO_AUTENTICADO]: {
        cuentaId: 99,
        rol: 'ALUMNO',
        alumnoId: 99,
      },
    };
    const contexto = crearContexto({
      handler: ControladorPrivado.prototype.ruta,
      clase: ControladorPrivado,
      request,
    });

    expect(() => guard.canActivate(contexto)).toThrow(DomainError);
    expect(request).not.toHaveProperty(CLAVE_USUARIO_AUTENTICADO);
    expect(request[CLAVE_USUARIO_AUTENTICADO]).toBeUndefined();
  });
});
