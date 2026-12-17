import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configurarApp } from '../../../common/http/configurar-app';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { TokenService } from '../../../identidad/infrastructure/security/token.service';
import { RolesGuard } from '../../../identidad/presentation/guards/roles.guard';
import { TokenGuard } from '../../../identidad/presentation/guards/token.guard';
import { ListarRegistrosService } from '../../application/services/listar-registros.service';
import { ObtenerDetalleRegistroService } from '../../application/services/obtener-detalle-registro.service';
import { NOMBRES_PLANIFICACION_PORT } from '../../application/ports/nombres-planificacion.port';
import type { NombresPlanificacionPort } from '../../application/ports/nombres-planificacion.port';
import { REGISTROS_LECTURA_PORT } from '../../application/ports/registros-lectura.port';
import type { RegistrosLecturaPort } from '../../application/ports/registros-lectura.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from '../../application/ports/relacion-entrenador-alumno.port';
import type { RelacionEntrenadorAlumnoPort } from '../../application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from '../../application/services/validar-acceso-alumno.service';
import { RegistrosController } from './registros.controller';

describe('Registros HTTP', () => {
  const obtener: jest.MockedFunction<ObtenerDetalleRegistroService['obtener']> =
    jest.fn();
  let app: INestApplication<App>;
  let entrenador: string;
  let alumno: string;
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const listarPorAlumno: jest.MockedFunction<
    RegistrosLecturaPort['listarPorAlumno']
  > = jest.fn();
  const obtenerDetalle: jest.MockedFunction<
    RegistrosLecturaPort['obtenerDetalle']
  > = jest.fn();
  const obtenerNombresDeDias: jest.MockedFunction<
    NombresPlanificacionPort['obtenerNombresDeDias']
  > = jest.fn();

  beforeAll(async () => {
    const jwt = new JwtService({
      secret: 'clave-ficticia-exclusiva-de-pruebas',
    });
    const tokens = new TokenService(jwt);
    entrenador = tokens.firmar({ sub: 1, rol: 'ENTRENADOR', usuario_id: 7 });
    alumno = tokens.firmar({ sub: 2, rol: 'ALUMNO', usuario_id: 5 });
    const modulo = await Test.createTestingModule({
      controllers: [RegistrosController],
      providers: [
        ListarRegistrosService,
        {
          provide: ObtenerDetalleRegistroService,
          useValue: { obtener } satisfies Pick<
            ObtenerDetalleRegistroService,
            'obtener'
          >,
        },
        ValidarAccesoAlumnoService,
        { provide: RELACION_ENTRENADOR_ALUMNO_PORT, useValue: { esAlumnoDe } },
        {
          provide: REGISTROS_LECTURA_PORT,
          useValue: {
            listarPorAlumno,
            obtenerDetalle,
          } satisfies RegistrosLecturaPort,
        },
        {
          provide: NOMBRES_PLANIFICACION_PORT,
          useValue: { obtenerNombresDeDias },
        },
        { provide: TokenService, useValue: tokens },
        { provide: APP_GUARD, useClass: TokenGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  });

  beforeEach(() => {
    esAlumnoDe.mockReset().mockResolvedValue(true);
    listarPorAlumno.mockReset().mockResolvedValue([]);
    obtenerDetalle.mockReset();
    obtener.mockReset();
    obtenerNombresDeDias.mockReset().mockResolvedValue([]);
  });

  afterEach(() => {
    expect(obtenerDetalle).not.toHaveBeenCalled();
    expect(obtener).not.toHaveBeenCalled();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rechaza solicitudes sin token', async () => {
    await request(app.getHttpServer())
      .get('/api/registros')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
    expect(listarPorAlumno).not.toHaveBeenCalled();
  });

  it('rechaza un token inválido', async () => {
    await request(app.getHttpServer())
      .get('/api/registros')
      .set('Authorization', 'Bearer invalido')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
    expect(listarPorAlumno).not.toHaveBeenCalled();
  });

  it('devuelve los registros ordenados con nombres y nulos para un entrenador autorizado', async () => {
    listarPorAlumno.mockResolvedValue([
      { id: 8, fecha: '2026-12-07', diaId: 2 },
      { id: 7, fecha: '2026-12-07', diaId: 3 },
    ]);
    obtenerNombresDeDias.mockResolvedValue([
      { diaId: 2, nombreDia: 'Fuerza', nombreRutina: 'Rutina' },
    ]);
    await request(app.getHttpServer())
      .get('/api/registros?alumno_id=5')
      .set('Authorization', `Bearer ${entrenador}`)
      .expect(200)
      .expect([
        {
          id: 8,
          fecha: '2026-12-07',
          dia_nombre: 'Fuerza',
          rutina_nombre: 'Rutina',
        },
        { id: 7, fecha: '2026-12-07', dia_nombre: null, rutina_nombre: null },
      ]);
    expect(esAlumnoDe).toHaveBeenCalledWith(5, 7);
    expect(listarPorAlumno).toHaveBeenCalledWith(5);
    expect(obtenerNombresDeDias).toHaveBeenCalledWith([2, 3]);
  });

  it.each(['ajeno', 'inexistente'])(
    'devuelve 403 para un alumno %s',
    async () => {
      esAlumnoDe.mockResolvedValue(false);
      await request(app.getHttpServer())
        .get('/api/registros?alumno_id=5')
        .set('Authorization', `Bearer ${entrenador}`)
        .expect(403)
        .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });
      expect(listarPorAlumno).not.toHaveBeenCalled();
      expect(obtenerNombresDeDias).not.toHaveBeenCalled();
    },
  );

  it('devuelve 422 si el entrenador omite el alumno', async () => {
    await request(app.getHttpServer())
      .get('/api/registros')
      .set('Authorization', `Bearer ${entrenador}`)
      .expect(422)
      .expect({ error: ERROR_ALUMNO_REQUERIDO });
    expect(listarPorAlumno).not.toHaveBeenCalled();
  });

  it.each([
    'abc',
    '0',
    '1.5',
    '-2',
    '',
    '2147483648',
    '9007199254740992',
    '5&alumno_id=6',
  ])('rechaza el parámetro inválido %s', async (valor) => {
    await request(app.getHttpServer())
      .get(`/api/registros?alumno_id=${valor}`)
      .set('Authorization', `Bearer ${entrenador}`)
      .expect(422)
      .expect({ error: ERROR_VALIDACION_POR_DEFECTO });
    expect(esAlumnoDe).not.toHaveBeenCalled();
    expect(listarPorAlumno).not.toHaveBeenCalled();
  });

  it.each([
    '',
    '?alumno_id=99',
    '?alumno_id=abc',
    '?alumno_id=2147483648',
    '?alumno_id=5&alumno_id=99',
    '?alumno_id%5Bid%5D=99',
  ])('el alumno consulta su propio historial con %s', async (consulta) => {
    listarPorAlumno.mockResolvedValue([
      { id: 1, fecha: '2026-12-01', diaId: 8 },
    ]);
    await request(app.getHttpServer())
      .get(`/api/registros${consulta}`)
      .set('Authorization', `Bearer ${alumno}`)
      .expect(200)
      .expect([
        { id: 1, fecha: '2026-12-01', dia_nombre: null, rutina_nombre: null },
      ]);
    expect(esAlumnoDe).not.toHaveBeenCalled();
    expect(listarPorAlumno).toHaveBeenCalledWith(5);
  });

  it('devuelve una lista vacía sin consultar nombres', async () => {
    await request(app.getHttpServer())
      .get('/api/registros')
      .set('Authorization', `Bearer ${alumno}`)
      .expect(200)
      .expect([]);
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
  });

  it('responde 500 ante un error inesperado de Registro', async () => {
    listarPorAlumno.mockRejectedValue(new Error('error inesperado'));
    await request(app.getHttpServer())
      .get('/api/registros')
      .set('Authorization', `Bearer ${alumno}`)
      .expect(500);
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
  });
});
