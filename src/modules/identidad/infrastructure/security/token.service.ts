import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { JwtModuleOptions } from '@nestjs/jwt';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SESION_REQUERIDA } from '../../../common/domain/mensajes-error';

export type RolToken = 'ENTRENADOR' | 'ALUMNO';

export interface PayloadToken {
  sub: number;
  rol: RolToken;
  usuario_id: number;
}

export const leerOpcionesJwt = (
  leer: (clave: string) => string | undefined,
): JwtModuleOptions => {
  const secret = leer('JWT_SECRET');
  if (!secret || secret.trim() === '') {
    throw new Error('Falta la variable de entorno JWT_SECRET.');
  }

  const expiresIn = leer('JWT_EXPIRES_IN');
  if (!expiresIn) {
    throw new Error('Falta la variable de entorno JWT_EXPIRES_IN.');
  }

  return {
    secret,
    signOptions: { expiresIn },
  } as JwtModuleOptions;
};

@Injectable()
export class TokenService {
  constructor(private readonly jwtService: JwtService) {}

  firmar(payload: PayloadToken): string {
    return this.jwtService.sign({
      sub: payload.sub,
      rol: payload.rol,
      usuario_id: payload.usuario_id,
    });
  }

  verificar(token: string): PayloadToken {
    try {
      const payload = this.jwtService.verify<PayloadToken>(token);

      if (
        typeof payload.sub !== 'number' ||
        (payload.rol !== 'ENTRENADOR' && payload.rol !== 'ALUMNO') ||
        typeof payload.usuario_id !== 'number'
      ) {
        throw new Error('Payload de token inválido.');
      }

      return {
        sub: payload.sub,
        rol: payload.rol,
        usuario_id: payload.usuario_id,
      };
    } catch {
      throw new DomainError('NO_AUTENTICADO', ERROR_SESION_REQUERIDA);
    }
  }
}
