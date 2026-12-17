import { JwtService } from '@nestjs/jwt';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SESION_REQUERIDA } from '../../../common/domain/mensajes-error';
import { leerOpcionesJwt, PayloadToken, TokenService } from './token.service';

const SECRETO = 'secreto-de-prueba';
const PAYLOAD: PayloadToken = {
  sub: 1,
  rol: 'ENTRENADOR',
  usuario_id: 10,
};

const crearTokenService = (secret = SECRETO): TokenService =>
  new TokenService(
    new JwtService({
      secret,
      signOptions: { expiresIn: '1h' },
    }),
  );

describe('TokenService', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('firma y verifica un token correctamente', () => {
    const servicio = crearTokenService();

    const token = servicio.firmar(PAYLOAD);

    expect(typeof token).toBe('string');
    expect(servicio.verificar(token)).toEqual(PAYLOAD);
  });

  it.each([
    ['sin sub', { rol: 'ENTRENADOR', usuario_id: 10 }],
    ['sin rol', { sub: 1, usuario_id: 10 }],
    ['sin usuario_id', { sub: 1, rol: 'ENTRENADOR' }],
    ['con rol inválido', { sub: 1, rol: 'ADMIN', usuario_id: 10 }],
  ])('rechaza un token bien firmado %s', (_caso, payloadInvalido) => {
    const jwt = new JwtService({
      secret: SECRETO,
      signOptions: { expiresIn: '1h' },
    });
    const servicio = new TokenService(jwt);
    const token = jwt.sign(payloadInvalido as object);

    expect(() => servicio.verificar(token)).toThrow(DomainError);
    expect(() => servicio.verificar(token)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('rechaza un token manipulado', () => {
    const servicio = crearTokenService();
    const token = servicio.firmar(PAYLOAD);
    const manipulado = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;

    expect(() => servicio.verificar(manipulado)).toThrow(DomainError);
    expect(() => servicio.verificar(manipulado)).toThrow(
      ERROR_SESION_REQUERIDA,
    );
  });

  it('rechaza un token firmado con otro secreto', () => {
    const servicio = crearTokenService();
    const otroServicio = crearTokenService('otro-secreto');
    const token = otroServicio.firmar(PAYLOAD);

    expect(() => servicio.verificar(token)).toThrow(DomainError);
    expect(() => servicio.verificar(token)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('rechaza un token vencido', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));

    const servicio = new TokenService(
      new JwtService({
        secret: SECRETO,
        signOptions: { expiresIn: '1s' },
      }),
    );

    const token = servicio.firmar(PAYLOAD);
    jest.advanceTimersByTime(2000);

    expect(() => servicio.verificar(token)).toThrow(DomainError);
    expect(() => servicio.verificar(token)).toThrow(ERROR_SESION_REQUERIDA);
  });

  it('firma solo los campos del contrato, sin datos sensibles', () => {
    const jwt = new JwtService({
      secret: SECRETO,
      signOptions: { expiresIn: '1h' },
    });
    const servicio = new TokenService(jwt);

    const token = servicio.firmar(PAYLOAD);
    const decodificado = jwt.decode<unknown>(token);
    if (typeof decodificado !== 'object' || decodificado === null) {
      throw new Error('Se esperaba un objeto en el payload del token.');
    }

    expect(Object.keys(decodificado).sort()).toEqual([
      'exp',
      'iat',
      'rol',
      'sub',
      'usuario_id',
    ]);
    expect(decodificado).not.toHaveProperty('correo');
    expect(decodificado).not.toHaveProperty('dni');
    expect(decodificado).not.toHaveProperty('contrasena');
    expect(decodificado).not.toHaveProperty('contrasena_hash');
  });
});

describe('leerOpcionesJwt', () => {
  it('falla si falta JWT_SECRET', () => {
    expect(() => leerOpcionesJwt(() => undefined)).toThrow(
      'Falta la variable de entorno JWT_SECRET.',
    );
  });

  it.each(['', '   '])(
    'falla si JWT_SECRET es inválido ("%s")',
    (secretInvalido) => {
      expect(() =>
        leerOpcionesJwt((clave) =>
          clave === 'JWT_SECRET' ? secretInvalido : '1h',
        ),
      ).toThrow('Falta la variable de entorno JWT_SECRET.');
    },
  );

  it('falla si falta JWT_EXPIRES_IN', () => {
    expect(() =>
      leerOpcionesJwt((clave) =>
        clave === 'JWT_SECRET' ? 'secreto' : undefined,
      ),
    ).toThrow('Falta la variable de entorno JWT_EXPIRES_IN.');
  });

  it('arma las opciones desde el entorno', () => {
    const opciones = leerOpcionesJwt((clave) => {
      if (clave === 'JWT_SECRET') return 'secreto';
      if (clave === 'JWT_EXPIRES_IN') return '1h';
      return undefined;
    });

    expect(opciones).toMatchObject({
      secret: 'secreto',
      signOptions: { expiresIn: '1h' },
    });
  });
});
