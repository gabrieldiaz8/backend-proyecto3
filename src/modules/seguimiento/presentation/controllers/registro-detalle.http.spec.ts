import { Controller, Get, Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  ERROR_REGISTRO_NO_EXISTE,
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { configurarApp } from '../../../common/http/configurar-app';
import { TokenService } from '../../../identidad/infrastructure/security/token.service';
import { RolesGuard } from '../../../identidad/presentation/guards/roles.guard';
import { TokenGuard } from '../../../identidad/presentation/guards/token.guard';
import { ListarRegistrosService } from '../../application/services/listar-registros.service';
import { ObtenerDetalleRegistroService } from '../../application/services/obtener-detalle-registro.service';
import { EJERCICIOS_BANCO_PORT } from '../../application/ports/ejercicios-banco.port';
import type { EjerciciosBancoPort } from '../../application/ports/ejercicios-banco.port';
import { NOMBRES_PLANIFICACION_PORT } from '../../application/ports/nombres-planificacion.port';
import type { NombresPlanificacionPort } from '../../application/ports/nombres-planificacion.port';
import { REGISTROS_LECTURA_PORT } from '../../application/ports/registros-lectura.port';
import type {
  RegistroDetalleDto,
  RegistrosLecturaPort,
} from '../../application/ports/registros-lectura.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from '../../application/ports/relacion-entrenador-alumno.port';
import type { RelacionEntrenadorAlumnoPort } from '../../application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from '../../application/services/validar-acceso-alumno.service';
import { RegistrosController } from './registros.controller';

@Controller('registros')
class AperturaDePruebaController {
  @Get('abrir')
  abrir() {
    return { ruta: 'apertura-de-prueba' };
  }
}

@Module({ controllers: [AperturaDePruebaController] })
class RegistroDePruebaModule {}

const REGISTRO: RegistroDetalleDto = {
  id: 12,
  alumnoId: 5,
  diaId: 4,
  fecha: '2026-12-07',
  observacionGeneral: null,
  ejercicios: [
    {
      ejercicioRutinaId: 30,
      ejercicioBancoId: 9,
      observacion: 'Primera sesión',
      plan: { semana: 2, rir: null, series: [{ numero: 1, repeticiones: 8 }] },
      series: [
        { numero: 2, peso: 0, repeticiones: 10 },
        { numero: 3, peso: null, repeticiones: null },
      ],
    },
    {
      ejercicioRutinaId: 10,
      ejercicioBancoId: 2,
      observacion: null,
      plan: null,
      series: [],
    },
    {
      ejercicioRutinaId: 20,
      ejercicioBancoId: 6,
      observacion: null,
      plan: { semana: 2, rir: 0, series: [] },
      series: [],
    },
  ],
};

describe('Detalle de registro HTTP', () => {
  let app: INestApplication<App>;
  let servicioDetalle: ObtenerDetalleRegistroService;
  let entrenador: string;
  let propietario: string;
  let otroAlumno: string;
  const listar: jest.MockedFunction<ListarRegistrosService['listar']> =
    jest.fn();
  const obtenerDetalle: jest.MockedFunction<
    RegistrosLecturaPort['obtenerDetalle']
  > = jest.fn();
  const listarPorAlumno: jest.MockedFunction<
    RegistrosLecturaPort['listarPorAlumno']
  > = jest.fn();
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const obtenerNombresDeDias: jest.MockedFunction<
    NombresPlanificacionPort['obtenerNombresDeDias']
  > = jest.fn();
  const buscarPorIds: jest.MockedFunction<EjerciciosBancoPort['buscarPorIds']> =
    jest.fn();

  beforeAll(async () => {
    const jwt = new JwtService({ secret: 'clave-ficticia-para-detalle-http' });
    const tokens = new TokenService(jwt);
    entrenador = tokens.firmar({ sub: 1, rol: 'ENTRENADOR', usuario_id: 7 });
    propietario = tokens.firmar({ sub: 2, rol: 'ALUMNO', usuario_id: 5 });
    otroAlumno = tokens.firmar({ sub: 3, rol: 'ALUMNO', usuario_id: 8 });

    @Module({
      controllers: [RegistrosController],
      providers: [
        ObtenerDetalleRegistroService,
        ValidarAccesoAlumnoService,
        {
          provide: ListarRegistrosService,
          useValue: { listar } satisfies Pick<ListarRegistrosService, 'listar'>,
        },
        {
          provide: REGISTROS_LECTURA_PORT,
          useValue: {
            obtenerDetalle,
            listarPorAlumno,
          } satisfies RegistrosLecturaPort,
        },
        {
          provide: RELACION_ENTRENADOR_ALUMNO_PORT,
          useValue: { esAlumnoDe } satisfies RelacionEntrenadorAlumnoPort,
        },
        {
          provide: NOMBRES_PLANIFICACION_PORT,
          useValue: { obtenerNombresDeDias } satisfies NombresPlanificacionPort,
        },
        {
          provide: EJERCICIOS_BANCO_PORT,
          useValue: { buscarPorIds } satisfies EjerciciosBancoPort,
        },
      ],
    })
    class SeguimientoDePruebaModule {}

    const modulo = await Test.createTestingModule({
      // Reproduce el orden relativo de los módulos en AppModule.
      imports: [RegistroDePruebaModule, SeguimientoDePruebaModule],
      providers: [
        { provide: TokenService, useValue: tokens },
        { provide: APP_GUARD, useClass: TokenGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    servicioDetalle = modulo.get(ObtenerDetalleRegistroService);
    app = modulo.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    configurarApp(app);
    await app.init();
  });

  beforeEach(() => {
    listar.mockReset().mockResolvedValue([]);
    obtenerDetalle.mockReset().mockResolvedValue(REGISTRO);
    listarPorAlumno.mockReset();
    esAlumnoDe.mockReset().mockResolvedValue(true);
    obtenerNombresDeDias.mockReset().mockResolvedValue([]);
    buscarPorIds.mockReset().mockResolvedValue([
      { id: 6, nombre: 'Press' },
      { id: 9, nombre: 'Sentadilla' },
    ]);
  });

  afterAll(async () => {
    await app?.close();
  });

  function consultar(ruta: string, token?: string) {
    const peticion = request(app.getHttpServer()).get(`/api/registros${ruta}`);
    return token === undefined
      ? peticion
      : peticion.set('Authorization', `Bearer ${token}`);
  }

  function esperarQueNoSeConsultenNombres() {
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  }

  it.each([undefined, 'invalido'])(
    'rechaza un token ausente o inválido (%s)',
    async (token) => {
      await consultar('/12', token)
        .expect(401)
        .expect({ error: ERROR_SESION_REQUERIDA });
      expect(obtenerDetalle).not.toHaveBeenCalled();
    },
  );

  it('devuelve al alumno propietario el contrato HTTP completo e ignora alumno_id', async () => {
    await consultar('/12?alumno_id=8', propietario)
      .expect(200)
      .expect({
        id: 12,
        fecha: '2026-12-07',
        dia: { id: 4, nombre: null },
        rutina_nombre: null,
        observacion_general: null,
        ejercicios: [
          {
            ejercicio_rutina_id: 30,
            ejercicio: { id: 9, nombre: 'Sentadilla' },
            observacion: 'Primera sesión',
            plan: {
              semana: 2,
              rir: null,
              series: [{ numero: 1, repeticiones: 8 }],
            },
            series: [
              { numero: 2, peso: 0, repeticiones: 10 },
              { numero: 3, peso: null, repeticiones: null },
            ],
          },
          {
            ejercicio_rutina_id: 10,
            ejercicio: { id: 2, nombre: null },
            observacion: null,
            plan: null,
            series: [],
          },
          {
            ejercicio_rutina_id: 20,
            ejercicio: { id: 6, nombre: 'Press' },
            observacion: null,
            plan: { semana: 2, rir: 0, series: [] },
            series: [],
          },
        ],
      });
    expect(obtenerDetalle).toHaveBeenCalledWith(12);
    expect(esAlumnoDe).not.toHaveBeenCalled();
    expect(obtenerNombresDeDias).toHaveBeenCalledWith([4]);
    expect(buscarPorIds).toHaveBeenCalledWith([9, 2, 6]);
  });

  it('rechaza al alumno ajeno aunque indique al propietario en la query', async () => {
    await consultar('/12?alumno_id=5', otroAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });
    expect(esAlumnoDe).not.toHaveBeenCalled();
    esperarQueNoSeConsultenNombres();
  });

  it.each([true, false])(
    'consulta la pertenencia al propietario real del registro (%s)',
    async (pertenece) => {
      esAlumnoDe.mockImplementation((alumnoId) =>
        Promise.resolve(alumnoId === 8 || pertenece),
      );
      const peticion = consultar('/12?alumno_id=8', entrenador);
      if (pertenece) {
        await peticion.expect(200);
      } else {
        await peticion
          .expect(403)
          .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });
        esperarQueNoSeConsultenNombres();
      }
      expect(esAlumnoDe).toHaveBeenCalledTimes(1);
      expect(esAlumnoDe).toHaveBeenCalledWith(5, 7);
    },
  );

  it('devuelve 404 para un registro inexistente sin consultar pertenencia ni nombres', async () => {
    obtenerDetalle.mockResolvedValue(null);

    await consultar('/99', entrenador)
      .expect(404)
      .expect({ error: ERROR_REGISTRO_NO_EXISTE });
    expect(obtenerDetalle).toHaveBeenCalledWith(99);
    expect(esAlumnoDe).not.toHaveBeenCalled();
    esperarQueNoSeConsultenNombres();
  });

  it.each([
    '0',
    '-1',
    '1.5',
    'abc',
    '2147483648',
    '9007199254740991',
    '9007199254740992',
  ])('devuelve 422 para el segmento inválido %s', async (id) => {
    await consultar(`/${id}`, propietario)
      .expect(422)
      .expect({ error: ERROR_VALIDACION_POR_DEFECTO });
    expect(obtenerDetalle).not.toHaveBeenCalled();
  });

  it('devuelve 500 ante un fallo inesperado de Registro', async () => {
    obtenerDetalle.mockRejectedValue(new Error('falló la lectura de Registro'));

    await consultar('/12', propietario).expect(500);
    esperarQueNoSeConsultenNombres();
  });

  it('consulta el máximo identificador y devuelve 404 si no existe', async () => {
    obtenerDetalle.mockResolvedValue(null);

    await consultar('/2147483647', entrenador).expect(404, {
      error: ERROR_REGISTRO_NO_EXISTE,
    });
    expect(obtenerDetalle).toHaveBeenCalledWith(2_147_483_647);
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it('resuelve /abrir en el controlador estático del módulo registrado primero', async () => {
    const obtener = jest.spyOn(servicioDetalle, 'obtener');
    try {
      await consultar('/abrir', propietario)
        .expect(200)
        .expect({ ruta: 'apertura-de-prueba' });
      expect(obtener).not.toHaveBeenCalled();
      expect(obtenerDetalle).not.toHaveBeenCalled();
    } finally {
      obtener.mockRestore();
    }
  });

  it('mantiene la ruta base conectada al listado', async () => {
    await consultar('', propietario).expect(200).expect([]);
    expect(listar).toHaveBeenCalledTimes(1);
    expect(obtenerDetalle).not.toHaveBeenCalled();
  });
});
