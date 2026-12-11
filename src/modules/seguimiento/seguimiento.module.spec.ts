import { Global, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { EjercicioBanco } from '../banco/infrastructure/entities/ejercicio-banco.entity';
import { configurarApp } from '../common/http/configurar-app';
import { Alumno } from '../identidad/infrastructure/entities/alumno.entity';
import { TokenService } from '../identidad/infrastructure/security/token.service';
import { RegistroEntrenamientoEntity } from '../registro/infrastructure/entities/registro-entrenamiento.entity';
import { ConsultarProgresionService } from './application/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from './application/listar-ejercicios-con-peso.service';
import { EJERCICIOS_BANCO_PORT } from './application/ports/ejercicios-banco.port';
import { PESOS_REGISTRADOS_PORT } from './application/ports/pesos-registrados.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from './application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from './application/validar-acceso-alumno.service';
import { BancoEjerciciosAdapter } from './infrastructure/adapters/banco-ejercicios.adapter';
import { IdentidadPertenenciaAdapter } from './infrastructure/adapters/identidad-pertenencia.adapter';
import { RegistroPesosAdapter } from './infrastructure/adapters/registro-pesos.adapter';
import { ProgresionController } from './presentation/progresion.controller';
import { SeguimientoModule } from './seguimiento.module';

const consultarFilas = jest.fn();
const existeAlumno = jest.fn();
const buscarEjercicios = jest.fn();
const consultaPesos = {
  innerJoin: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  addSelect: jest.fn().mockReturnThis(),
  distinct: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  getRawMany: consultarFilas,
};
const repositorios = new Map<unknown, object>([
  [Alumno, { exists: existeAlumno }],
  [EjercicioBanco, { find: buscarEjercicios }],
  [RegistroEntrenamientoEntity, { createQueryBuilder: () => consultaPesos }],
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
        JWT_SECRET: 'clave-ficticia-seguimiento-module',
        JWT_EXPIRES_IN: '1h',
      }),
    },
  ],
  exports: [DATA_SOURCE, ConfigService],
})
class InfraestructuraDePruebaModule {}

describe('SeguimientoModule', () => {
  let modulo: TestingModule;
  let app: INestApplication<App>;
  let entrenador: string;

  beforeAll(async () => {
    modulo = await Test.createTestingModule({
      imports: [InfraestructuraDePruebaModule, SeguimientoModule],
    }).compile();
    entrenador = modulo.get(TokenService).firmar({
      sub: 1,
      rol: 'ENTRENADOR',
      usuario_id: 7,
    });
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    consultarFilas.mockReset();
    existeAlumno.mockReset().mockResolvedValue(true);
    buscarEjercicios
      .mockReset()
      .mockResolvedValue([
        { id: 8, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      ]);
  });

  afterAll(async () => {
    await (app ?? modulo)?.close();
  });

  it('resuelve el controlador, los servicios y los adaptadores de los tres puertos', () => {
    const seguimiento = modulo.select(SeguimientoModule);
    const local = { strict: true };
    expect(seguimiento.get(ProgresionController, local)).toBeInstanceOf(
      ProgresionController,
    );
    expect(
      seguimiento.get(ListarEjerciciosConPesoService, local),
    ).toBeInstanceOf(ListarEjerciciosConPesoService);
    expect(seguimiento.get(ConsultarProgresionService, local)).toBeInstanceOf(
      ConsultarProgresionService,
    );
    expect(seguimiento.get(ValidarAccesoAlumnoService, local)).toBeInstanceOf(
      ValidarAccesoAlumnoService,
    );
    expect(
      seguimiento.get(RELACION_ENTRENADOR_ALUMNO_PORT, local),
    ).toBeInstanceOf(IdentidadPertenenciaAdapter);
    expect(seguimiento.get(EJERCICIOS_BANCO_PORT, local)).toBeInstanceOf(
      BancoEjerciciosAdapter,
    );
    expect(seguimiento.get(PESOS_REGISTRADOS_PORT, local)).toBeInstanceOf(
      RegistroPesosAdapter,
    );
  });

  it('sirve el selector usando los proveedores importados hasta el límite de persistencia', async () => {
    consultarFilas.mockResolvedValue([{ ejercicioBancoId: 8 }]);

    await request(app.getHttpServer())
      .get('/api/progresion/ejercicios?alumno_id=5')
      .auth(entrenador, { type: 'bearer' })
      .expect(200, [{ ejercicio_id: 8, nombre: 'Sentadilla' }]);

    expect(existeAlumno).toHaveBeenCalledWith({
      where: { id: 5, entrenador: { id: 7 } },
    });
    expect(consultarFilas).toHaveBeenCalledTimes(1);
    expect(buscarEjercicios).toHaveBeenCalledTimes(1);
  });

  it('sirve la progresión usando los proveedores importados hasta el límite de persistencia', async () => {
    consultarFilas.mockResolvedValue([
      { fecha: '2026-12-04', peso: '18.75' },
      { fecha: '2026-12-04', peso: '12' },
    ]);

    await request(app.getHttpServer())
      .get('/api/progresion?ejercicio_id=8&alumno_id=5')
      .auth(entrenador, { type: 'bearer' })
      .expect(200, {
        ejercicio: { id: 8, nombre: 'Sentadilla' },
        puntos: [{ fecha: '2026-12-04', peso_maximo: 18.75 }],
      });
  });

  it.each(['/api/registros', '/api/registros/9'])(
    'mantiene %s sin registrar',
    async (ruta) => {
      await request(app.getHttpServer())
        .get(ruta)
        .auth(entrenador, { type: 'bearer' })
        .expect(404);
    },
  );
});
