import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../../common/domain/mensajes-error';
import { RolCuenta } from '../../domain/cuenta';
import { CLAVE_METADATA_PUBLICO } from '../decorators/public.decorator';
import { CLAVE_METADATA_ROLES } from '../decorators/roles.decorator';
import {
  CLAVE_USUARIO_AUTENTICADO,
  UsuarioAutenticado,
} from '../decorators/usuario-autenticado.decorator';

type RequestConUsuario = {
  [CLAVE_USUARIO_AUTENTICADO]?: UsuarioAutenticado;
};

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const esPublico = this.reflector.getAllAndOverride<boolean>(
      CLAVE_METADATA_PUBLICO,
      [context.getHandler(), context.getClass()],
    );

    if (esPublico) {
      return true;
    }

    const roles = this.reflector.getAllAndOverride<RolCuenta[]>(
      CLAVE_METADATA_ROLES,
      [context.getHandler(), context.getClass()],
    );

    if (roles === undefined) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestConUsuario>();
    const usuario = request[CLAVE_USUARIO_AUTENTICADO];

    if (!usuario) {
      throw new DomainError('NO_AUTENTICADO', ERROR_SESION_REQUERIDA);
    }

    if (roles.length === 0 || !roles.includes(usuario.rol)) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return true;
  }
}
