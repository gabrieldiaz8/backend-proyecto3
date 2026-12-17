import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { QueryFailedError } from 'typeorm';
import { AppModule } from '../../app.module';
import { Reloj, RelojFijo } from '../common/domain/reloj';
import { configurarApp } from '../common/http/configurar-app';
import { TokenService } from '../identidad/infrastructure/security/token.service';
import { Rutina } from '../planificacion/infrastructure/entities/rutina.entity';
import { RegistroEntrenamientoEntity } from './infrastructure/entities/registro-entrenamiento.entity';

describe('Composición HTTP de Registro y Seguimiento', () => {
  let app: INestApplication<App>;
  const buscarRutinas = jest.fn().mockResolvedValue([]);
  const buscarRegistros = jest.fn().mockResolvedValue([]);
  const buscarDetalle = jest.fn().mockResolvedValue(null);
  const buscarRegistro = jest.fn();
  const insertar = jest.fn();
  const actualizar = jest.fn();
  const manager = { insert: insertar, update: actualizar };
  const transaccion = jest.fn(
    (operacion: (gestor: typeof manager) => Promise<unknown>) =>
      operacion(manager),
  );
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
          findOne: buscarRegistro,
          manager: { transaction: transaccion },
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
      .overrideProvider(Reloj)
      .useValue(new RelojFijo('2026-12-13'))
      .compile();
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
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

  it.each([
    ['versión desactualizada', true, undefined, 409],
    ['alta simultánea', false, 'UQ_4e32fa462d1c1d3eb464a710796', 409],
    ['unicidad de una serie', false, 'UQ_707aba66fcc31f2fe694510ed18', 500],
  ] as const)(
    'responde %s con el estado esperado',
    async (_, existente, constraint, estado) => {
      const fecha = '2026-12-13';
      buscarRutinas.mockResolvedValueOnce([
        {
          id: 7,
          alumnoId: 3,
          nombre: 'Rutina',
          descripcion: null,
          fechaInicio: fecha,
          fechaInicioFijada: true,
          duracionSemanas: 1,
          estadoPublicacion: 'PUBLICADA',
          semanas: [],
          dias: [
            {
              id: 5,
              nombre: 'Pierna',
              orden: 1,
              eliminado: false,
              ejercicios: [],
            },
          ],
        },
      ]);
      buscarRegistro.mockResolvedValueOnce(
        existente
          ? {
              id: 10,
              version: 1,
              alumnoId: 3,
              diaId: 5,
              fecha,
              observacionGeneral: null,
              ejercicios: [],
            }
          : null,
      );
      if (existente) {
        actualizar.mockResolvedValueOnce({ affected: 0 });
      } else {
        insertar.mockRejectedValueOnce(
          new QueryFailedError(
            'SQL privado',
            [],
            Object.assign(new Error('Detalle privado'), {
              code: '23505',
              constraint,
            }),
          ),
        );
      }

      const token = app
        .get(TokenService)
        .firmar({ sub: 1, rol: 'ALUMNO', usuario_id: 3 });
      const respuesta = await request(app.getHttpServer())
        .put('/api/registros')
        .auth(token, { type: 'bearer' })
        .send({ dia_id: 5, fecha, ejercicios: [] })
        .expect(estado);
      if (estado === 409) {
        expect(respuesta.body).toEqual({
          error:
            'El registro fue modificado por otra operación. Volvé a abrirlo antes de guardar.',
        });
      } else {
        expect(respuesta.body).toEqual({
          statusCode: 500,
          message: 'Internal server error',
        });
      }
      expect(transaccion).toHaveBeenCalledTimes(1);
      expect(existente ? actualizar : insertar).toHaveBeenCalledTimes(1);
    },
  );
});
