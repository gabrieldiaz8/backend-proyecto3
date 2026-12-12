import {
  ArgumentsHost,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DomainError, TipoErrorDominio } from '../domain/domain.error';
import { DomainExceptionFilter } from './domain-exception.filter';

const crearHost = () => {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
};

describe('DomainExceptionFilter', () => {
  const casosDominio: Array<[TipoErrorDominio, number]> = [
    ['NO_AUTENTICADO', 401],
    ['SIN_PERMISO', 403],
    ['NO_ENCONTRADO', 404],
    ['VALIDACION', 422],
  ];

  it.each(casosDominio)(
    'mapea DomainError %s a %i y responde { error }',
    (tipo, estadoEsperado) => {
      const { host, status, json } = crearHost();

      new DomainExceptionFilter().catch(
        new DomainError(tipo, 'mensaje de prueba'),
        host,
      );

      expect(status).toHaveBeenCalledWith(estadoEsperado);
      expect(json).toHaveBeenCalledWith({ error: 'mensaje de prueba' });
    },
  );

  const casosHttp: Array<[string, HttpException, number]> = [
    ['ForbiddenException', new ForbiddenException('acceso denegado'), 403],
    ['NotFoundException', new NotFoundException('no encontrado'), 404],
    [
      'UnprocessableEntityException',
      new UnprocessableEntityException('entidad inválida'),
      422,
    ],
  ];

  it.each(casosHttp)(
    'mapea %s con el mismo status y responde { error }',
    (_nombre, exception, estadoEsperado) => {
      const { host, status, json } = crearHost();

      new DomainExceptionFilter().catch(exception, host);

      expect(status).toHaveBeenCalledWith(estadoEsperado);
      expect(json).toHaveBeenCalledWith({ error: exception.message });
    },
  );

  it('usa el primer mensaje cuando el mensaje de Nest es un array', () => {
    const { host, status, json } = crearHost();
    const exception = new HttpException(
      { statusCode: 400, message: ['primer error', 'segundo error'] },
      400,
    );

    new DomainExceptionFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ error: 'primer error' });
  });

  it('extrae el mensaje de una HttpException con cuerpo objeto', () => {
    const { host, status, json } = crearHost();
    const exception = new HttpException(
      { statusCode: 409, message: 'conflicto personalizado' },
      409,
    );

    new DomainExceptionFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({ error: 'conflicto personalizado' });
  });
});
