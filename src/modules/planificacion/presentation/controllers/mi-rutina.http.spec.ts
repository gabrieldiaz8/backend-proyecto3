import { Global, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { In } from 'typeorm';
import { EjercicioBanco } from '../../../banco/infrastructure/entities/ejercicio-banco.entity';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../../common/domain/mensajes-error';
import { Reloj, RelojFijo } from '../../../common/domain/reloj';
import { configurarApp } from '../../../common/http/configurar-app';
import { TokenService } from '../../../identidad/infrastructure/security/token.service';
import { ConsultarMiRutinaUseCase } from '../../application/use-cases/consultar-mi-rutina.use-case';
import { DiaEntrenamiento } from '../../domain/dia-entrenamiento';
import { EjercicioBancoPort } from '../../domain/ejercicio-banco.port';
import { EjercicioRutina } from '../../domain/ejercicio-rutina';
import { Rutina } from '../../domain/rutina';
import { RutinaRepository } from '../../domain/rutina.repository';
import { BancoEjercicioAdapter } from '../../infrastructure/adapters/banco-ejercicio.adapter';
import { Rutina as RutinaEntity } from '../../infrastructure/entities/rutina.entity';
import { RutinaMapper } from '../../infrastructure/mappers/rutina.mapper';
import { TypeOrmRutinaRepository } from '../../infrastructure/repositories/typeorm-rutina.repository';
import { PlanificacionModule } from '../../planificacion.module';
import type { MiRutinaResponseDto } from '../dto/mi-rutina-response.dto';
import { MiRutinaController } from './mi-rutina.controller';

const ALUMNO_ID = 20;
const HOY = '2026-06-15';
const RUTA = '/api/mi-rutina';
const buscarRutinas = jest.fn();
const buscarEjercicios = jest.fn();
const repositorios = new Map<unknown, object>([
  [RutinaEntity, { find: buscarRutinas }],
  [EjercicioBanco, { find: buscarEjercicios }],
]);
const DATA_SOURCE = getDataSourceToken();

@Global()
@Module({
  providers: [
    {
      provide: DATA_SOURCE,
      useValue: {
        entityMetadatas: [],
        options: { type: 'postgres' },
        getRepository: (entidad: unknown) => repositorios.get(entidad) ?? {},
      },
    },
    {
      provide: ConfigService,
      useValue: new ConfigService({
        JWT_SECRET: 'clave-ficticia-mi-rutina-http',
        JWT_EXPIRES_IN: '1h',
      }),
    },
  ],
  exports: [DATA_SOURCE, ConfigService],
})
class InfraestructuraDePruebaModule {}

function rutinaGuardada(alumnoId = ALUMNO_ID, fechaInicio = '2026-06-08') {
  return RutinaMapper.aEntidad(
    Rutina.reconstituir({
      id: alumnoId === ALUMNO_ID ? 12 : 13,
      alumnoId,
      nombre: 'Fuerza',
      descripcion: null,
      fechaInicio,
      fechaInicioFijada: true,
      duracionSemanas: 2,
      estadoPublicacion: 'PUBLICADA',
      dias: [
        DiaEntrenamiento.reconstituir({
          id: 5,
          nombre: 'Piernas',
          orden: 1,
          eliminado: false,
          ejercicios: [
            EjercicioRutina.reconstituir({
              id: 31,
              ejercicioBancoId: 8,
              orden: 1,
              eliminado: false,
              descansoSegundos: 90,
              indicaciones: 'Controlar la bajada',
              series: [
                { id: 1, semana: 1, numero: 1, repeticiones: 12 },
                { id: 2, semana: 2, numero: 1, repeticiones: 10 },
                { id: 3, semana: 2, numero: 2, repeticiones: 8 },
              ],
            }),
          ],
        }),
      ],
      semanas: [{ id: 1, numero: 2, rir: 0 }],
    }),
  );
}

const RESPUESTA: MiRutinaResponseDto = {
  rutina: {
    id: 12,
    nombre: 'Fuerza',
    descripcion: null,
    fecha_inicio: '2026-06-08',
    fecha_fin: '2026-06-21',
    duracion_semanas: 2,
    semana_actual: 2,
    rir: 0,
    dias: [
      {
        id: 5,
        nombre: 'Piernas',
        orden: 1,
        ejercicios: [
          {
            ejercicio_rutina_id: 31,
            ejercicio: {
              id: 8,
              nombre: 'Sentadilla',
              grupo_muscular: 'Piernas',
            },
            orden: 1,
            descanso_segundos: 90,
            indicaciones: 'Controlar la bajada',
            series: [
              { numero: 1, repeticiones: 10 },
              { numero: 2, repeticiones: 8 },
            ],
          },
        ],
      },
    ],
  },
};

describe('GET /api/mi-rutina con PlanificacionModule', () => {
  let modulo: TestingModule;
  let app: INestApplication<App>;
  let alumno: string;
  let entrenador: string;

  beforeAll(async () => {
    modulo = await Test.createTestingModule({
      imports: [InfraestructuraDePruebaModule, PlanificacionModule],
    })
      .overrideProvider(Reloj)
      .useValue(new RelojFijo(HOY))
      .compile();
    const tokens = modulo.get(TokenService);
    alumno = tokens.firmar({ sub: 1, rol: 'ALUMNO', usuario_id: ALUMNO_ID });
    entrenador = tokens.firmar({ sub: 2, rol: 'ENTRENADOR', usuario_id: 7 });
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await (app ?? modulo)?.close();
  });

  beforeEach(() => {
    buscarRutinas.mockReset().mockResolvedValue([rutinaGuardada()]);
    buscarEjercicios
      .mockReset()
      .mockResolvedValue([
        { id: 8, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      ]);
  });

  it('resuelve el controlador y los proveedores reales de Planificación', () => {
    const planificacion = modulo.select(PlanificacionModule);
    const local = { strict: true };
    expect(planificacion.get(MiRutinaController, local)).toBeInstanceOf(
      MiRutinaController,
    );
    expect(planificacion.get(ConsultarMiRutinaUseCase, local)).toBeInstanceOf(
      ConsultarMiRutinaUseCase,
    );
    expect(planificacion.get(RutinaRepository, local)).toBeInstanceOf(
      TypeOrmRutinaRepository,
    );
    expect(planificacion.get(EjercicioBancoPort, local)).toBeInstanceOf(
      BancoEjercicioAdapter,
    );
  });

  it('responde 200 con el contrato completo y usa los repositorios reales con persistencia simulada', async () => {
    await request(app.getHttpServer())
      .get(RUTA)
      .auth(alumno, { type: 'bearer' })
      .expect(200, RESPUESTA);

    expect(buscarRutinas).toHaveBeenCalledTimes(1);
    expect(buscarRutinas).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { alumnoId: ALUMNO_ID, estadoPublicacion: 'PUBLICADA' },
        relations: { dias: { ejercicios: { series: true } }, semanas: true },
      }),
    );
    expect(buscarEjercicios).toHaveBeenCalledTimes(1);
    expect(buscarEjercicios).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: In([8]) } }),
    );
  });

  it('responde 200 con rutina null si la única publicada ya finalizó', async () => {
    buscarRutinas.mockResolvedValue([rutinaGuardada(ALUMNO_ID, '2026-05-01')]);

    await request(app.getHttpServer())
      .get(RUTA)
      .auth(alumno, { type: 'bearer' })
      .expect(200, { rutina: null });
    expect(buscarEjercicios).not.toHaveBeenCalled();
  });

  it('ignora los parámetros ajenos al contrato y consulta solo al alumno del token', async () => {
    buscarRutinas.mockImplementation(
      ({ where }: { where: { alumnoId: number } }) =>
        Promise.resolve([rutinaGuardada(where.alumnoId)]),
    );

    await request(app.getHttpServer())
      .get(RUTA)
      .query({ alumno_id: 99, alumnoId: 99 })
      .auth(alumno, { type: 'bearer' })
      .expect(200, RESPUESTA);
    expect(buscarRutinas).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { alumnoId: ALUMNO_ID, estadoPublicacion: 'PUBLICADA' },
      }),
    );
  });

  it('responde 401 sin autenticación', async () => {
    await request(app.getHttpServer())
      .get(RUTA)
      .expect(401, { error: ERROR_SESION_REQUERIDA });
    expect(buscarRutinas).not.toHaveBeenCalled();
  });

  it('responde 403 al entrenador autenticado aunque indique alumno_id', async () => {
    await request(app.getHttpServer())
      .get(RUTA)
      .query({ alumno_id: ALUMNO_ID })
      .auth(entrenador, { type: 'bearer' })
      .expect(403, { error: ERROR_SIN_PERMISO_ROL });
    expect(buscarRutinas).not.toHaveBeenCalled();
  });
});
