import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppController } from './../src/app.controller';
import { AppService } from './../src/app.service';
import { DomainError } from './../src/modules/common/domain/domain.error';
import { configurarApp } from './../src/modules/common/http/configurar-app';

class CuerpoDePruebaDto {
  @IsString({ message: 'El nombre es obligatorio.' })
  nombre: string;
}

@Controller('pruebas')
class PruebasController {
  @Get('401')
  noAutenticado(): never {
    throw new DomainError('NO_AUTENTICADO', 'No autenticado.');
  }

  @Get('403')
  sinPermiso(): never {
    throw new DomainError('SIN_PERMISO', 'Sin permiso.');
  }

  @Get('404')
  noEncontrado(): never {
    throw new DomainError('NO_ENCONTRADO', 'No encontrado.');
  }

  @Get('422')
  validacionDeDominio(): never {
    throw new DomainError('VALIDACION', 'Validación de dominio.');
  }

  @Post('validacion')
  validacionDePipe(@Body() cuerpo: CuerpoDePruebaDto): CuerpoDePruebaDto {
    return cuerpo;
  }
}

describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController, PruebasController],
      providers: [AppService],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  it('GET /api responde Hello World!', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('Hello World!');
  });

  it.each([
    ['401', 'No autenticado.'],
    ['403', 'Sin permiso.'],
    ['404', 'No encontrado.'],
    ['422', 'Validación de dominio.'],
  ])('GET /api/pruebas/%s responde { error }', (ruta, mensaje) => {
    return request(app.getHttpServer())
      .get(`/api/pruebas/${ruta}`)
      .expect(Number(ruta))
      .expect({ error: mensaje });
  });

  it('POST /api/pruebas/validacion responde 422 con el mensaje del DTO', () => {
    return request(app.getHttpServer())
      .post('/api/pruebas/validacion')
      .send({})
      .expect(422)
      .expect({ error: 'El nombre es obligatorio.' });
  });

  it('POST /api/pruebas/validacion descarta los campos extra', () => {
    return request(app.getHttpServer())
      .post('/api/pruebas/validacion')
      .send({ nombre: 'Lolo', extra: 'descartar' })
      .expect(201)
      .expect({ nombre: 'Lolo' });
  });

  afterEach(async () => {
    await app.close();
  });
});
