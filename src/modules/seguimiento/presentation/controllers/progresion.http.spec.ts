import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { configurarApp } from '../../../common/http/configurar-app';
import { TokenService } from '../../../identidad/infrastructure/security/token.service';
import { RolesGuard } from '../../../identidad/presentation/guards/roles.guard';
import { TokenGuard } from '../../../identidad/presentation/guards/token.guard';
import { ConsultarProgresionService } from '../../application/services/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from '../../application/services/listar-ejercicios-con-peso.service';
import { EJERCICIOS_BANCO_PORT } from '../../application/ports/ejercicios-banco.port';
import type { EjerciciosBancoPort } from '../../application/ports/ejercicios-banco.port';
import { PESOS_REGISTRADOS_PORT } from '../../application/ports/pesos-registrados.port';
import type { PesosRegistradosPort } from '../../application/ports/pesos-registrados.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from '../../application/ports/relacion-entrenador-alumno.port';
import type { RelacionEntrenadorAlumnoPort } from '../../application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from '../../application/services/validar-acceso-alumno.service';
import type { PesoRegistrado } from '../../domain/progresion';
import { ProgresionController } from './progresion.controller';

const SELECTOR = '/api/progresion/ejercicios';
const PROGRESION = '/api/progresion';
const EJERCICIO = { id: 8, nombre: 'Sentadilla' };
const FECHA = '2026-12-01';
const PESOS_INVALIDOS: PesoRegistrado[] = [null, NaN, Infinity].map((peso) => ({
  fecha: FECHA,
  peso,
}));

describe('Progresión HTTP', () => {
  let app: INestApplication<App>;
  let entrenador: string;
  let alumno: string;
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const listarEjercicioIdsConPeso: jest.MockedFunction<
    PesosRegistradosPort['listarEjercicioIdsConPeso']
  > = jest.fn();
  const obtenerPesos: jest.MockedFunction<
    PesosRegistradosPort['obtenerPesos']
  > = jest.fn();
  const buscarPorIds: jest.MockedFunction<EjerciciosBancoPort['buscarPorIds']> =
    jest.fn();

  beforeAll(async () => {
    const jwt = new JwtService({ secret: 'clave-ficticia-progresion-http' });
    const modulo = await Test.createTestingModule({
      controllers: [ProgresionController],
      providers: [
        ListarEjerciciosConPesoService,
        ConsultarProgresionService,
        ValidarAccesoAlumnoService,
        {
          provide: RELACION_ENTRENADOR_ALUMNO_PORT,
          useValue: { esAlumnoDe } satisfies RelacionEntrenadorAlumnoPort,
        },
        {
          provide: PESOS_REGISTRADOS_PORT,
          useValue: {
            listarEjercicioIdsConPeso,
            obtenerPesos,
          } satisfies PesosRegistradosPort,
        },
        {
          provide: EJERCICIOS_BANCO_PORT,
          useValue: { buscarPorIds } satisfies EjerciciosBancoPort,
        },
        { provide: JwtService, useValue: jwt },
        TokenService,
        { provide: APP_GUARD, useClass: TokenGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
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
    esAlumnoDe.mockReset().mockResolvedValue(true);
    listarEjercicioIdsConPeso.mockReset().mockResolvedValue([]);
    obtenerPesos.mockReset().mockResolvedValue([]);
    buscarPorIds.mockReset().mockResolvedValue([EJERCICIO]);
  });

  afterAll(async () => {
    await app?.close();
  });

  function esperarSinLecturas() {
    expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
    expect(obtenerPesos).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  }

  describe.each([
    { ruta: SELECTOR, parametros: [] },
    { ruta: PROGRESION, parametros: ['ejercicio_id=8'] },
  ])('$ruta', ({ ruta, parametros }) => {
    function url(...adicionales: string[]) {
      const consulta = [...parametros, ...adicionales].join('&');
      return consulta ? ruta + '?' + consulta : ruta;
    }

    it.each(['ausente', 'inválido'])(
      'devuelve 401 con token %s',
      async (estado) => {
        const peticion = request(app.getHttpServer()).get(url('alumno_id=5'));
        if (estado === 'inválido') {
          peticion.set('Authorization', 'Bearer invalido');
        }
        await peticion.expect(401, { error: ERROR_SESION_REQUERIDA });
        expect(esAlumnoDe).not.toHaveBeenCalled();
        esperarSinLecturas();
      },
    );

    it.each([
      'alumno_id=99',
      'alumno_id=abc',
      'alumno_id=2147483648',
      'alumno_id=5&alumno_id=6',
      'alumno_id%5B%5D=99',
      'alumno_id=99&alumno_id%5B%5D=6',
    ])('usa el alumno autenticado aunque reciba %s', async (consulta) => {
      await request(app.getHttpServer())
        .get(url(consulta))
        .auth(alumno, { type: 'bearer' })
        .expect(200);
      expect(esAlumnoDe).not.toHaveBeenCalled();
      if (ruta === SELECTOR) {
        expect(listarEjercicioIdsConPeso.mock.calls).toEqual([[5]]);
        expect(obtenerPesos).not.toHaveBeenCalled();
      } else {
        expect(obtenerPesos.mock.calls).toEqual([[5, 8]]);
        expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
      }
    });

    it('devuelve 403 para un entrenador sin pertenencia', async () => {
      esAlumnoDe.mockResolvedValue(false);
      await request(app.getHttpServer())
        .get(url('alumno_id=5'))
        .auth(entrenador, { type: 'bearer' })
        .expect(403, { error: ERROR_SIN_ACCESO_AL_ALUMNO });
      expect(esAlumnoDe.mock.calls).toEqual([[5, 7]]);
      esperarSinLecturas();
    });

    it('devuelve 422 si el entrenador omite el alumno', async () => {
      await request(app.getHttpServer())
        .get(url())
        .auth(entrenador, { type: 'bearer' })
        .expect(422, { error: ERROR_ALUMNO_REQUERIDO });
      expect(esAlumnoDe).not.toHaveBeenCalled();
      esperarSinLecturas();
    });

    it.each([
      'alumno_id=abc',
      'alumno_id=2147483648',
      'alumno_id=5&alumno_id=6',
      'alumno_id%5B%5D=5',
      'alumno_id=5&alumno_id%5B%5D=6',
    ])('devuelve 422 para un entrenador con %s', async (consulta) => {
      await request(app.getHttpServer())
        .get(url(consulta))
        .auth(entrenador, { type: 'bearer' })
        .expect(422, { error: ERROR_VALIDACION_POR_DEFECTO });
      expect(esAlumnoDe).not.toHaveBeenCalled();
      esperarSinLecturas();
    });
  });

  describe('selector de ejercicios', () => {
    afterEach(() => {
      expect(obtenerPesos).not.toHaveBeenCalled();
    });

    it('consulta por lote y devuelve nombres ordenados para el entrenador asociado', async () => {
      const ids = [30, 11, 8, 4, 25];
      listarEjercicioIdsConPeso.mockResolvedValue(ids);
      buscarPorIds.mockResolvedValue([
        EJERCICIO,
        { id: 11, nombre: 'aguila' },
        { id: 4, nombre: 'Águila' },
      ]);

      await request(app.getHttpServer())
        .get(SELECTOR + '?alumno_id=6')
        .auth(entrenador, { type: 'bearer' })
        .expect(200, [
          { ejercicio_id: 4, nombre: 'Águila' },
          { ejercicio_id: 11, nombre: 'aguila' },
          { ejercicio_id: 8, nombre: 'Sentadilla' },
          { ejercicio_id: 25, nombre: null },
          { ejercicio_id: 30, nombre: null },
        ]);
      expect(esAlumnoDe.mock.calls).toEqual([[6, 7]]);
      expect(listarEjercicioIdsConPeso.mock.calls).toEqual([[6]]);
      expect(buscarPorIds.mock.calls).toEqual([[ids]]);
    });

    it('devuelve una lista vacía sin consultar Banco', async () => {
      await request(app.getHttpServer())
        .get(SELECTOR)
        .auth(alumno, { type: 'bearer' })
        .expect(200, []);
      expect(listarEjercicioIdsConPeso.mock.calls).toEqual([[5]]);
      expect(buscarPorIds).not.toHaveBeenCalled();
    });

    it('devuelve 500 si Registro falla al listar ejercicios', async () => {
      listarEjercicioIdsConPeso.mockRejectedValue(
        new Error('falló el listado de Registro'),
      );
      await request(app.getHttpServer())
        .get(SELECTOR)
        .auth(alumno, { type: 'bearer' })
        .expect(500);
      expect(buscarPorIds).not.toHaveBeenCalled();
    });

    it('devuelve 500 si Banco falla al leer los nombres', async () => {
      listarEjercicioIdsConPeso.mockResolvedValue([8]);
      buscarPorIds.mockRejectedValue(new Error('falló Banco'));
      await request(app.getHttpServer())
        .get(SELECTOR)
        .auth(alumno, { type: 'bearer' })
        .expect(500);
      expect(buscarPorIds.mock.calls).toEqual([[[8]]]);
    });
  });

  describe('consulta de progresión', () => {
    const url = PROGRESION + '?ejercicio_id=8';

    afterEach(() => {
      expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
    });

    it.each([
      '',
      'ejercicio_id=abc',
      'ejercicio_id=8.5',
      'ejercicio_id=2147483648',
      'ejercicio_id=9007199254740991',
      'ejercicio_id=9007199254740992',
      'ejercicio_id=8&ejercicio_id=9',
      'ejercicio_id%5B%5D=8',
      'ejercicio_id=8&ejercicio_id%5B%5D=9',
    ])(
      'devuelve 422 para ejercicio_id inválido o ausente (%s) en ambos roles',
      async (consulta) => {
        await request(app.getHttpServer())
          .get(consulta ? PROGRESION + '?' + consulta : PROGRESION)
          .auth(alumno, { type: 'bearer' })
          .expect(422, { error: ERROR_VALIDACION_POR_DEFECTO });
        await request(app.getHttpServer())
          .get(PROGRESION + '?alumno_id=5' + (consulta ? '&' + consulta : ''))
          .auth(entrenador, { type: 'bearer' })
          .expect(422, { error: ERROR_VALIDACION_POR_DEFECTO });
        expect(esAlumnoDe).not.toHaveBeenCalled();
        esperarSinLecturas();
      },
    );

    it('consulta el máximo ID admitido y devuelve 404 si no existe', async () => {
      buscarPorIds.mockResolvedValue([]);
      await request(app.getHttpServer())
        .get(PROGRESION + '?ejercicio_id=2147483647')
        .auth(alumno, { type: 'bearer' })
        .expect(404, { error: ERROR_EJERCICIO_NO_EXISTE_EN_BANCO });
      expect(obtenerPesos).toHaveBeenCalledWith(5, 2_147_483_647);
      expect(buscarPorIds).toHaveBeenCalledWith([2_147_483_647]);
    });

    it('aplica RN-18 sobre los pesos del alumno asociado y devuelve solo el contrato HTTP', async () => {
      obtenerPesos.mockResolvedValue([
        { fecha: '2026-12-03', peso: 0 },
        { fecha: FECHA, peso: 2 },
        { fecha: '2026-12-02', peso: 5.125 },
        { fecha: FECHA, peso: 7.375 },
        ...PESOS_INVALIDOS.map(({ peso }) => ({ fecha: '2026-12-04', peso })),
      ]);

      await request(app.getHttpServer())
        .get(url + '&alumno_id=6')
        .auth(entrenador, { type: 'bearer' })
        .expect(200, {
          ejercicio: EJERCICIO,
          puntos: [
            { fecha: FECHA, peso_maximo: 7.375 },
            { fecha: '2026-12-02', peso_maximo: 5.125 },
            { fecha: '2026-12-03', peso_maximo: 0 },
          ],
        });
      expect(esAlumnoDe.mock.calls).toEqual([[6, 7]]);
      expect(obtenerPesos.mock.calls).toEqual([[6, 8]]);
      expect(buscarPorIds.mock.calls).toEqual([[[8]]]);
    });

    it('devuelve puntos vacíos si el ejercicio existe y los pesos son inválidos', async () => {
      obtenerPesos.mockResolvedValue(PESOS_INVALIDOS);
      await request(app.getHttpServer())
        .get(url)
        .auth(alumno, { type: 'bearer' })
        .expect(200, { ejercicio: EJERCICIO, puntos: [] });
    });

    it('conserva el historial cuando falta el ejercicio y el único peso válido es cero', async () => {
      buscarPorIds.mockResolvedValue([]);
      obtenerPesos.mockResolvedValue([
        ...PESOS_INVALIDOS,
        { fecha: FECHA, peso: 0 },
      ]);
      await request(app.getHttpServer())
        .get(url)
        .auth(alumno, { type: 'bearer' })
        .expect(200, {
          ejercicio: { id: 8, nombre: null },
          puntos: [{ fecha: FECHA, peso_maximo: 0 }],
        });
    });

    it('devuelve 404 cuando falta el ejercicio y no hay pesos históricos válidos', async () => {
      buscarPorIds.mockResolvedValue([]);
      obtenerPesos.mockResolvedValue(PESOS_INVALIDOS);
      await request(app.getHttpServer())
        .get(url)
        .auth(alumno, { type: 'bearer' })
        .expect(404, { error: ERROR_EJERCICIO_NO_EXISTE_EN_BANCO });
    });

    it('devuelve 500 si Registro falla al leer pesos', async () => {
      obtenerPesos.mockRejectedValue(new Error('falló la lectura de pesos'));
      await request(app.getHttpServer())
        .get(url)
        .auth(alumno, { type: 'bearer' })
        .expect(500);
      expect(buscarPorIds).not.toHaveBeenCalled();
    });

    it('devuelve 500 si Banco falla aunque haya historial válido', async () => {
      obtenerPesos.mockResolvedValue([{ fecha: FECHA, peso: 0 }]);
      buscarPorIds.mockRejectedValue(new Error('falló Banco'));
      await request(app.getHttpServer())
        .get(url)
        .auth(alumno, { type: 'bearer' })
        .expect(500);
      expect(buscarPorIds.mock.calls).toEqual([[[8]]]);
    });
  });
});
