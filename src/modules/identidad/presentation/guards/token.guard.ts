import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SESION_REQUERIDA } from '../../../common/domain/mensajes-error';
import { TokenService } from '../../infrastructure/security/token.service';
import { CLAVE_METADATA_PUBLICO } from '../decorators/public.decorator';
import {
  CLAVE_USUARIO_AUTENTICADO,
  UsuarioAutenticado,
} from '../decorators/usuario-autenticado.decorator';

type RequestConUsuario = {
  headers?: Record<string, string | string[] | undefined>;
  [CLAVE_USUARIO_AUTENTICADO]?: UsuarioAutenticado;
};

@Injectable()
export class TokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const esPublico = this.reflector.getAllAndOverride<boolean>(
      CLAVE_METADATA_PUBLICO,
      [context.getHandler(), context.getClass()],
    );

    if (esPublico) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestConUsuario>();
    delete request[CLAVE_USUARIO_AUTENTICADO];

    const token = this.extraerToken(request.headers?.authorization);
    const payload = this.tokenService.verificar(token);

    const usuario: UsuarioAutenticado = {
      cuentaId: payload.sub,
      rol: payload.rol,
    };

    if (payload.rol === 'ENTRENADOR') {
      usuario.entrenadorId = payload.usuario_id;
    } else {
      usuario.alumnoId = payload.usuario_id;
    }

    request[CLAVE_USUARIO_AUTENTICADO] = usuario;

    return true;
  }

  private extraerToken(encabezado: string | string[] | undefined): string {
    if (typeof encabezado !== 'string') {
      throw new DomainError('NO_AUTENTICADO', ERROR_SESION_REQUERIDA);
    }

    const partes = encabezado.trim().split(/\s+/);

    if (
      partes.length !== 2 ||
      partes[0].toLowerCase() !== 'bearer' ||
      partes[1].length === 0
    ) {
      throw new DomainError('NO_AUTENTICADO', ERROR_SESION_REQUERIDA);
    }

    return partes[1];
  }
}
