import { Global, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { In } from 'typeorm';
import { EjercicioBanco } from '../banco/infrastructure/entities/ejercicio-banco.entity';
import { configurarApp } from '../common/http/configurar-app';
import { Alumno } from '../identidad/infrastructure/entities/alumno.entity';
import { TokenService } from '../identidad/infrastructure/security/token.service';
import { DiaEntrenamiento } from '../planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { RegistroEntrenamientoEntity } from '../registro/infrastructure/entities/registro-entrenamiento.entity';
import { ConsultarProgresionService } from './application/services/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from './application/services/listar-ejercicios-con-peso.service';
import { ListarRegistrosService } from './application/services/listar-registros.service';
import { ObtenerDetalleRegistroService } from './application/services/obtener-detalle-registro.service';
import { EJERCICIOS_BANCO_PORT } from './application/ports/ejercicios-banco.port';
import { NOMBRES_PLANIFICACION_PORT } from './application/ports/nombres-planificacion.port';
import { PESOS_REGISTRADOS_PORT } from './application/ports/pesos-registrados.port';
import { REGISTROS_LECTURA_PORT } from './application/ports/registros-lectura.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from './application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from './application/services/validar-acceso-alumno.service';
import { BancoEjerciciosAdapter } from './infrastructure/adapters/banco-ejercicios.adapter';
import { IdentidadPertenenciaAdapter } from './infrastructure/adapters/identidad-pertenencia.adapter';
import { NombresPlanificacionAdapter } from './infrastructure/adapters/nombres-planificacion.adapter';
import { RegistroLecturaAdapter } from './infrastructure/adapters/registro-lectura.adapter';
import { RegistroPesosAdapter } from './infrastructure/adapters/registro-pesos.adapter';
import { ProgresionController } from './presentation/controllers/progresion.controller';
import { RegistrosController } from './presentation/controllers/registros.controller';
import { SeguimientoModule } from './seguimiento.module';

const consultarFilas = jest.fn();
const existeAlumno = jest.fn();
const buscarEjercicios = jest.fn();
const buscarRegistros = jest.fn();
const buscarDias = jest.fn();
const buscarDetalle = jest.fn();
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
const consultaDetalle = {
  leftJoinAndSelect: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  addOrderBy: jest.fn().mockReturnThis(),
  getOne: buscarDetalle,
};
const consultarRegistro = jest.fn();
const repositorios = new Map<unknown, object>([
  [Alumno, { exists: existeAlumno }],
  [EjercicioBanco, { find: buscarEjercicios }],
  [DiaEntrenamiento, { find: buscarDias }],
  [
    RegistroEntrenamientoEntity,
    {
      find: buscarRegistros,
      createQueryBuilder: consultarRegistro,
    },
  ],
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
  let alumno: string;

  beforeAll(async () => {
    modulo = await Test.createTestingModule({
      imports: [InfraestructuraDePruebaModule, SeguimientoModule],
    }).compile();
    entrenador = modulo.get(TokenService).firmar({
      sub: 1,
      rol: 'ENTRENADOR',
      usuario_id: 7,
    });
    alumno = modulo.get(TokenService).firmar({
      sub: 2,
      rol: 'ALUMNO',
      usuario_id: 5,
    });
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    consultarFilas.mockReset();
    consultarRegistro.mockReset().mockReturnValue(consultaPesos);
    buscarRegistros.mockReset().mockResolvedValue([]);
    buscarDias.mockReset().mockResolvedValue([]);
    buscarDetalle.mockReset().mockResolvedValue(null);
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

  it('resuelve los controladores, servicios y adaptadores de progresión, historial y detalle', () => {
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
    expect(seguimiento.get(RegistrosController, local)).toBeInstanceOf(
      RegistrosController,
    );
    expect(seguimiento.get(ListarRegistrosService, local)).toBeInstanceOf(
      ListarRegistrosService,
    );
    expect(
      seguimiento.get(ObtenerDetalleRegistroService, local),
    ).toBeInstanceOf(ObtenerDetalleRegistroService);
    expect(seguimiento.get(NOMBRES_PLANIFICACION_PORT, local)).toBeInstanceOf(
      NombresPlanificacionAdapter,
    );
    expect(seguimiento.get(REGISTROS_LECTURA_PORT, local)).toBeInstanceOf(
      RegistroLecturaAdapter,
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

  describe('historial', () => {
    it.each([
      { caso: 'el alumno', esEntrenador: false, ruta: '/api/registros' },
      {
        caso: 'el alumno que indica otro alumno_id',
        esEntrenador: false,
        ruta: '/api/registros?alumno_id=99',
      },
      {
        caso: 'el entrenador asociado',
        esEntrenador: true,
        ruta: '/api/registros?alumno_id=5',
      },
    ])(
      'lista y resuelve nombres en lote para $caso',
      async ({ esEntrenador, ruta }) => {
        buscarRegistros.mockResolvedValue([
          { id: 9, fecha: '2026-12-04', diaId: 3 },
          { id: 8, fecha: '2026-12-04', diaId: 4 },
          { id: 7, fecha: '2026-12-01', diaId: 3 },
        ]);
        buscarDias.mockResolvedValue([
          { id: 3, nombre: 'Piernas', rutina: { id: 2, nombre: 'Fuerza' } },
        ]);

        const nombres = { dia_nombre: 'Piernas', rutina_nombre: 'Fuerza' };
        await request(app.getHttpServer())
          .get(ruta)
          .auth(esEntrenador ? entrenador : alumno, { type: 'bearer' })
          .expect(200, [
            { id: 9, fecha: '2026-12-04', ...nombres },
            {
              id: 8,
              fecha: '2026-12-04',
              dia_nombre: null,
              rutina_nombre: null,
            },
            { id: 7, fecha: '2026-12-01', ...nombres },
          ]);

        if (esEntrenador) {
          expect(existeAlumno).toHaveBeenCalledWith({
            where: { id: 5, entrenador: { id: 7 } },
          });
        } else {
          expect(existeAlumno).not.toHaveBeenCalled();
        }
        expect(buscarRegistros).toHaveBeenCalledTimes(1);
        expect(buscarRegistros).toHaveBeenCalledWith({
          select: { id: true, fecha: true, diaId: true },
          where: { alumnoId: 5 },
          order: { fecha: 'DESC', id: 'DESC' },
        });
        expect(buscarDias).toHaveBeenCalledTimes(1);
        expect(buscarDias).toHaveBeenCalledWith(
          expect.objectContaining({ where: { id: In([3, 4]) } }),
        );
      },
    );

    it('devuelve un historial vacío sin consultar nombres', async () => {
      await request(app.getHttpServer())
        .get('/api/registros')
        .auth(alumno, { type: 'bearer' })
        .expect(200, []);

      expect(buscarRegistros).toHaveBeenCalledTimes(1);
      expect(buscarDias).not.toHaveBeenCalled();
    });

    it.each([
      ['/api/registros', 422, 'Tenés que indicar el alumno.'],
      ['/api/registros?alumno_id=5', 403, 'No tenés acceso a este alumno.'],
    ] as const)(
      'rechaza el listado del entrenador en %s',
      async (ruta, status, error) => {
        existeAlumno.mockResolvedValue(false);

        await request(app.getHttpServer())
          .get(ruta)
          .auth(entrenador, { type: 'bearer' })
          .expect(status, { error });

        expect(buscarRegistros).not.toHaveBeenCalled();
        expect(buscarDias).not.toHaveBeenCalled();
      },
    );
  });

  describe('detalle', () => {
    const series = [
      { numero: 1, peso: 0, repeticiones: null },
      { numero: 2, peso: null, repeticiones: 7 },
    ];
    const plan = {
      semana: 2,
      rir: 0,
      series: [{ numero: 1, repeticiones: 10 }],
    };
    const registro = {
      id: 9,
      alumnoId: 5,
      diaId: 3,
      fecha: '2026-12-04',
      observacionGeneral: 'Entrenamiento completo',
      ejercicios: [
        {
          ejercicioRutinaId: 12,
          ejercicioBancoId: 8,
          observacion: 'Controlar la bajada',
          plan,
          series,
        },
      ],
    };

    beforeEach(() => {
      consultarRegistro.mockReturnValue(consultaDetalle);
      buscarDetalle.mockResolvedValue(registro);
      buscarDias.mockResolvedValue([
        { id: 3, nombre: 'Piernas', rutina: { id: 2, nombre: 'Fuerza' } },
      ]);
    });

    it.each(['alumno', 'entrenador'] as const)(
      'devuelve al %s autorizado los nombres y datos históricos del registro',
      async (rol) => {
        await request(app.getHttpServer())
          .get('/api/registros/9?alumno_id=99')
          .auth(rol === 'alumno' ? alumno : entrenador, { type: 'bearer' })
          .expect(200, {
            id: 9,
            fecha: '2026-12-04',
            dia: { id: 3, nombre: 'Piernas' },
            rutina_nombre: 'Fuerza',
            observacion_general: 'Entrenamiento completo',
            ejercicios: [
              {
                ejercicio_rutina_id: 12,
                ejercicio: { id: 8, nombre: 'Sentadilla' },
                observacion: 'Controlar la bajada',
                plan,
                series,
              },
            ],
          });

        expect(consultaDetalle.where).toHaveBeenCalledWith(
          'registro.id = :registroId',
          { registroId: 9 },
        );
        if (rol === 'entrenador') {
          expect(existeAlumno).toHaveBeenCalledWith({
            where: { id: 5, entrenador: { id: 7 } },
          });
        } else {
          expect(existeAlumno).not.toHaveBeenCalled();
        }
        expect(buscarDias).toHaveBeenCalledWith(
          expect.objectContaining({ where: { id: In([3]) } }),
        );
        expect(buscarEjercicios).toHaveBeenCalledTimes(1);
      },
    );

    it.each(['alumno', 'entrenador'] as const)(
      'rechaza al %s ajeno antes de consultar nombres',
      async (rol) => {
        buscarDetalle.mockResolvedValue({ ...registro, alumnoId: 99 });
        existeAlumno.mockResolvedValue(false);

        await request(app.getHttpServer())
          .get('/api/registros/9?alumno_id=5')
          .auth(rol === 'alumno' ? alumno : entrenador, { type: 'bearer' })
          .expect(403, { error: 'No tenés acceso a este alumno.' });

        if (rol === 'entrenador') {
          expect(existeAlumno).toHaveBeenCalledWith({
            where: { id: 99, entrenador: { id: 7 } },
          });
        }
        expect(buscarDetalle).toHaveBeenCalledTimes(1);
        expect(buscarDias).not.toHaveBeenCalled();
        expect(buscarEjercicios).not.toHaveBeenCalled();
      },
    );

    it('devuelve 404 cuando el repositorio no encuentra el registro', async () => {
      buscarDetalle.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get('/api/registros/99')
        .auth(entrenador, { type: 'bearer' })
        .expect(404, { error: 'El registro no existe.' });

      expect(buscarDetalle).toHaveBeenCalledTimes(1);
      expect(existeAlumno).not.toHaveBeenCalled();
      expect(buscarDias).not.toHaveBeenCalled();
      expect(buscarEjercicios).not.toHaveBeenCalled();
    });
  });
});
