import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { DomainError } from '../domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../domain/mensajes-error';
import { DomainExceptionFilter } from './domain-exception.filter';

const primerMensajeDeValidacion = (
  errores: ValidationError[],
): string | undefined => {
  for (const error of errores) {
    const mensaje = error.constraints
      ? Object.values(error.constraints)[0]
      : undefined;

    if (mensaje) return mensaje;

    const mensajeHijo = primerMensajeDeValidacion(error.children ?? []);
    if (mensajeHijo) return mensajeHijo;
  }

  return undefined;
};

export const configurarApp = (app: INestApplication): void => {
  app.setGlobalPrefix('api');
  const origenFrontend = process.env.FRONTEND_ORIGIN;
  if (origenFrontend) {
    app.enableCors({ origin: origenFrontend });
  }
  app.useGlobalFilters(new DomainExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errores: ValidationError[]) =>
        new DomainError(
          'VALIDACION',
          primerMensajeDeValidacion(errores) ??
            ERROR_VALIDACION_POR_DEFECTO,
        ),
    }),
  );
};
