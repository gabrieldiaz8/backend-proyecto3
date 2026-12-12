import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../app.module';
import { configurarApp } from '../common/http/configurar-app';
import { TokenService } from '../identidad/infrastructure/security/token.service';
import { Rutina } from '../planificacion/infrastructure/entities/rutina.entity';
import { RegistroEntrenamientoEntity } from './infrastructure/entities/registro-entrenamiento.entity';

describe('Composición HTTP de Registro y Seguimiento', () => {
  let app: INestApplication<App>;
  const buscarRutinas = jest.fn().mockResolvedValue([]);
  const buscarRegistros = jest.fn().mockResolvedValue([]);
  const buscarDetalle = jest.fn().mockResolvedValue(null);
  const detalle = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getOne: buscarDetalle,
  };

  beforeAll(async () => {
    const repositorios = new Map<unknown, object>([
      [Rutina, { find: buscarRutinas }],
      [
        RegistroEntrenamientoEntity,
        {
          find: buscarRegistros,
          createQueryBuilder: () => detalle,
        },
      ],
    ]);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDataSourceToken())
      .useValue({
        entityMetadatas: [],
        options: { type: 'postgres' },
        getRepository: (entidad: unknown) => repositorios.get(entidad) ?? {},
      })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          DB_HOST: '127.0.0.1',
          DB_PORT: '5432',
          DB_USER: 'prueba',
          DB_PASSWORD: 'prueba',
          DB_NAME: 'prueba',
          DB_SYNCHRONIZE: 'false',
          JWT_SECRET: 'clave-ficticia-rutas-registro',
          JWT_EXPIRES_IN: '1h',
        }),
      )
      .compile();
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('despacha abrir y PUT a Registro y listado y detalle a Seguimiento', async () => {
    const token = app
      .get(TokenService)
      .firmar({ sub: 1, rol: 'ALUMNO', usuario_id: 3 });
    const http = request(app.getHttpServer());
    const fecha = '2000-01-01';
    const rechazo = { error: 'El día no pertenece a tu rutina vigente.' };
    await http
      .get(`/api/registros/abrir?dia_id=5&fecha=${fecha}`)
      .auth(token, { type: 'bearer' })
      .expect(422, rechazo);
    await http
      .put('/api/registros')
      .auth(token, { type: 'bearer' })
      .send({ dia_id: 5, fecha, ejercicios: [] })
      .expect(422, rechazo);
    expect(buscarRutinas).toHaveBeenCalledTimes(2);
    expect(buscarDetalle).not.toHaveBeenCalled();

    await http
      .get('/api/registros')
      .auth(token, { type: 'bearer' })
      .expect(200, []);
    await http
      .get('/api/registros/5')
      .auth(token, { type: 'bearer' })
      .expect(404, { error: 'El registro no existe.' });
    expect(buscarRegistros).toHaveBeenCalledTimes(1);
    expect(buscarDetalle).toHaveBeenCalledTimes(1);
  });
});
