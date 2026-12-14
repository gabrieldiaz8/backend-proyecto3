import type { INestApplication } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
} from '../../../common/domain/mensajes-error';
import { Reloj, RelojFijo } from '../../../common/domain/reloj';
import { configurarApp } from '../../../common/http/configurar-app';
import { AlumnosQueryService } from '../../../identidad/application/services/alumnos-query.service';
import { TokenService } from '../../../identidad/infrastructure/security/token.service';
import { AlumnosController } from '../../../identidad/presentation/controllers/alumnos.controller';
import { RolesGuard } from '../../../identidad/presentation/guards/roles.guard';
import { TokenGuard } from '../../../identidad/presentation/guards/token.guard';
import { ConfigurarRirUseCase } from '../../application/use-cases/configurar-rir.use-case';
import { ListarRutinasAlumnoUseCase } from '../../application/use-cases/listar-rutinas-alumno.use-case';
import { ProponerFechaInicioUseCase } from '../../application/use-cases/proponer-fecha-inicio.use-case';
import { PublicarRutinaUseCase } from '../../application/use-cases/publicar-rutina.use-case';
import { QuitarDiaUseCase } from '../../application/use-cases/quitar-dia.use-case';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { MENSAJE_SEMANA_INVALIDA } from '../../domain/errors/configuracion-semanal.errors';
import {
  MENSAJE_RUTINA_NO_ENCONTRADA,
  MENSAJE_RUTINA_SIN_EJERCICIOS,
} from '../../domain/errors/rutina.errors';
import { Rutina } from '../../domain/rutina';
import { RutinaRepository } from '../../domain/rutina.repository';
import type { RutinaGuardada } from '../../domain/rutina.repository';
import { VigenciaService } from '../../domain/vigencia.service';
import { PlanificacionModule } from '../../planificacion.module';
import { AlumnoRutinasController } from './alumno-rutinas.controller';
import { EstructuraRutinaController } from './estructura-rutina.controller';
import { MiRutinaController } from './mi-rutina.controller';
import { RutinaController } from './rutina.controller';

const HOY = '2026-12-01';
const RUTINA = Rutina.reconstituir({
  id: 12,
  alumnoId: 5,
  nombre: 'Fuerza',
  descripcion: null,
  fechaInicio: null,
  fechaInicioFijada: false,
  duracionSemanas: 4,
  estadoPublicacion: 'BORRADOR',
}) as RutinaGuardada;
const CONSULTAS = ['rutinas', 'rutinas/fecha-inicio-propuesta'];
const IDS_INVALIDOS = [
  'abc',
  '0',
  '-1',
  '1.5',
  '1e3',
  '+1',
  '2147483648',
  '9007199254740992',
];

describe('Identificadores HTTP de Planificación', () => {
  let app: INestApplication<App>;
  let entrenador: string;
  let alumno: string;
  const buscarPorId: jest.MockedFunction<RutinaRepository['buscarPorId']> =
    jest.fn();
  const buscarPorAlumno: jest.MockedFunction<
    RutinaRepository['buscarPorAlumno']
  > = jest.fn();
  const buscarPublicadasPorAlumno: jest.MockedFunction<
    RutinaRepository['buscarPublicadasPorAlumno']
  > = jest.fn();
  const perteneceAlEntrenador: jest.MockedFunction<
    AlumnoEntrenadorPort['perteneceAlEntrenador']
  > = jest.fn();

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [
        AlumnosController,
        AlumnoRutinasController,
        RutinaController,
        EstructuraRutinaController,
      ],
      providers: [
        ListarRutinasAlumnoUseCase,
        ProponerFechaInicioUseCase,
        PublicarRutinaUseCase,
        QuitarDiaUseCase,
        ConfigurarRirUseCase,
        VigenciaService,
        {
          provide: RutinaRepository,
          useValue: { buscarPorId, buscarPorAlumno, buscarPublicadasPorAlumno },
        },
        { provide: AlumnoEntrenadorPort, useValue: { perteneceAlEntrenador } },
        { provide: AlumnosQueryService, useValue: { listar: () => [] } },
        { provide: Reloj, useValue: new RelojFijo(HOY) },
        {
          provide: JwtService,
          useValue: new JwtService({
            secret: 'clave-ficticia-planificacion-http',
          }),
        },
        TokenService,
        { provide: APP_GUARD, useClass: TokenGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    })
      .useMocker(() => ({}))
      .compile();
    const tokens = modulo.get(TokenService);
    entrenador = tokens.firmar({ sub: 1, rol: 'ENTRENADOR', usuario_id: 7 });
    alumno = tokens.firmar({ sub: 2, rol: 'ALUMNO', usuario_id: 5 });
    app = modulo.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    configurarApp(app);
    await app.init();
  });

  beforeEach(() => {
    buscarPorId.mockReset().mockResolvedValue(null);
    buscarPorAlumno.mockReset().mockResolvedValue([]);
    buscarPublicadasPorAlumno.mockReset().mockResolvedValue([]);
    perteneceAlEntrenador.mockReset().mockResolvedValue(true);
  });

  afterAll(async () => {
    await app?.close();
  });

  function consulta(id: string, sufijo: string) {
    return request(app.getHttpServer()).get(
      `/api/alumnos/${encodeURIComponent(id)}/${sufijo}`,
    );
  }

  it('registra una sola vez el controlador unificado en Planificación', () => {
    const controladores: unknown = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      PlanificacionModule,
    );
    expect(controladores).toEqual([
      RutinaController,
      AlumnoRutinasController,
      EstructuraRutinaController,
      MiRutinaController,
    ]);
  });

  it.each(CONSULTAS)('protege %s con autenticación y rol', async (sufijo) => {
    await consulta('5', sufijo).expect(401, { error: ERROR_SESION_REQUERIDA });
    await consulta('5', sufijo)
      .auth(alumno, { type: 'bearer' })
      .expect(403, { error: ERROR_SIN_PERMISO_ROL });
    expect(perteneceAlEntrenador).not.toHaveBeenCalled();
  });

  it.each(IDS_INVALIDOS)(
    'rechaza %s en ambas consultas de alumno',
    async (id) => {
      for (const sufijo of CONSULTAS) {
        await consulta(id, sufijo)
          .auth(entrenador, { type: 'bearer' })
          .expect(403, { error: ERROR_SIN_ACCESO_AL_ALUMNO });
      }
      expect(perteneceAlEntrenador).not.toHaveBeenCalled();
      expect(buscarPorAlumno).not.toHaveBeenCalled();
      expect(buscarPublicadasPorAlumno).not.toHaveBeenCalled();
    },
  );

  it.each(CONSULTAS)(
    'devuelve 403 si la pertenencia falla en %s',
    async (sufijo) => {
      perteneceAlEntrenador.mockResolvedValue(false);
      await consulta('2147483647', sufijo)
        .auth(entrenador, { type: 'bearer' })
        .expect(403, { error: ERROR_SIN_ACCESO_AL_ALUMNO });
      expect(perteneceAlEntrenador).toHaveBeenCalledWith(2_147_483_647, 7);
      expect(buscarPorAlumno).not.toHaveBeenCalled();
      expect(buscarPublicadasPorAlumno).not.toHaveBeenCalled();
    },
  );

  it('mantiene las dos respuestas y la ruta de Identidad con prefijo compartido', async () => {
    buscarPorAlumno.mockResolvedValue([RUTINA]);
    await consulta('005', 'rutinas')
      .auth(entrenador, { type: 'bearer' })
      .expect(200, [
        {
          id: 12,
          nombre: 'Fuerza',
          situacion: 'BORRADOR',
          fecha_inicio: null,
          fecha_fin: null,
        },
      ]);
    await consulta('005', 'rutinas/fecha-inicio-propuesta')
      .auth(entrenador, { type: 'bearer' })
      .expect(200, { fecha_inicio: HOY });
    await request(app.getHttpServer())
      .get('/api/alumnos')
      .auth(entrenador, { type: 'bearer' })
      .expect(200, []);
    expect(buscarPorAlumno).toHaveBeenCalledWith(5);
    expect(buscarPublicadasPorAlumno).toHaveBeenCalledWith(5);
  });

  it.each([...IDS_INVALIDOS, '001'])(
    'publicar devuelve 404 para %s',
    async (id) => {
      await request(app.getHttpServer())
        .post(`/api/rutinas/${encodeURIComponent(id)}/publicar`)
        .auth(entrenador, { type: 'bearer' })
        .send({})
        .expect(404, { error: MENSAJE_RUTINA_NO_ENCONTRADA });
      expect(buscarPorId).toHaveBeenCalledWith(0);
      expect(perteneceAlEntrenador).not.toHaveBeenCalled();
    },
  );

  it('publicar consulta el máximo permitido como ID válido', async () => {
    await request(app.getHttpServer())
      .post('/api/rutinas/2147483647/publicar')
      .auth(entrenador, { type: 'bearer' })
      .send({})
      .expect(404, { error: MENSAJE_RUTINA_NO_ENCONTRADA });
    expect(buscarPorId).toHaveBeenCalledWith(2_147_483_647);
  });

  it('conserva el 422 del DTO de publicación con una fecha inválida', async () => {
    await request(app.getHttpServer())
      .post('/api/rutinas/12/publicar')
      .auth(entrenador, { type: 'bearer' })
      .send({ fecha_inicio: 'inválida' })
      .expect(422);
    expect(buscarPorId).not.toHaveBeenCalled();
  });

  it('conserva la regla que impide publicar un borrador sin ejercicios', async () => {
    buscarPorId.mockResolvedValue(RUTINA);
    await request(app.getHttpServer())
      .post('/api/rutinas/12/publicar')
      .auth(entrenador, { type: 'bearer' })
      .send({})
      .expect(422, { error: MENSAJE_RUTINA_SIN_EJERCICIOS });
    expect(perteneceAlEntrenador).toHaveBeenCalledWith(5, 7);
  });

  it('conserva el 403 de una rutina ajena aunque el ID de su día sea inválido', async () => {
    buscarPorId.mockResolvedValue(RUTINA);
    perteneceAlEntrenador.mockResolvedValue(false);
    await request(app.getHttpServer())
      .delete('/api/rutinas/12/dias/abc')
      .auth(entrenador, { type: 'bearer' })
      .expect(403, { error: ERROR_SIN_ACCESO_AL_ALUMNO });
    expect(perteneceAlEntrenador).toHaveBeenCalledWith(5, 7);
  });

  it('conserva el 422 de una semana inválida', async () => {
    buscarPorId.mockResolvedValue(RUTINA);
    await request(app.getHttpServer())
      .put('/api/rutinas/12/semanas/abc/rir')
      .auth(entrenador, { type: 'bearer' })
      .send({ rir: null })
      .expect(422, { error: MENSAJE_SEMANA_INVALIDA });
  });
});
