import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  DomainError,
  TipoErrorDominio,
} from '../domain/domain.error';

const ESTADO_POR_TIPO: Record<TipoErrorDominio, number> = {
  NO_AUTENTICADO: 401,
  SIN_PERMISO: 403,
  NO_ENCONTRADO: 404,
  VALIDACION: 422,
};

const extraerMensaje = (
  cuerpo: string | object,
  mensajePorDefecto: string,
): string => {
  if (typeof cuerpo === 'string') {
    return cuerpo;
  }

  const mensaje = (cuerpo as Record<string, unknown>).message;

  if (Array.isArray(mensaje)) {
    return String(mensaje[0]);
  }

  if (typeof mensaje === 'string') {
    return mensaje;
  }

  return mensajePorDefecto;
};

@Catch(DomainError, HttpException)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(exception: DomainError | HttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof DomainError) {
      response
        .status(ESTADO_POR_TIPO[exception.tipo])
        .json({ error: exception.message });
      return;
    }

    response.status(exception.getStatus()).json({
      error: extraerMensaje(exception.getResponse(), exception.message),
    });
  }
}
