import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SESION_REQUERIDA } from '../../../common/domain/mensajes-error';
import { RolCuenta } from '../../domain/cuenta';

export const CLAVE_USUARIO_AUTENTICADO = 'usuarioAutenticado';

export interface UsuarioAutenticado {
  cuentaId: number;
  rol: RolCuenta;
  entrenadorId?: number;
  alumnoId?: number;
}

export const UsuarioAutenticado = createParamDecorator(
  (_data: unknown, contexto: ExecutionContext): UsuarioAutenticado => {
    const request = contexto
      .switchToHttp()
      .getRequest<Record<string, unknown>>();
    const usuario = request[CLAVE_USUARIO_AUTENTICADO];

    if (!usuario) {
      throw new DomainError('NO_AUTENTICADO', ERROR_SESION_REQUERIDA);
    }

    return usuario as UsuarioAutenticado;
  },
);
