import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { RelojSistema } from '../src/modules/common/domain/reloj';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
} from '../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../src/modules/common/http/configurar-app';
import { Alumno } from '../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../src/modules/identidad/infrastructure/security/token.service';
import { sumarDias } from '../src/modules/planificacion/domain/fecha-calendario';
import { Rutina } from '../src/modules/planificacion/infrastructure/entities/rutina.entity';

jest.setTimeout(30000);

// No numérico, para no chocar con DNIs reales ni de la semilla.
const PREFIJO_DNI = `r${Math.floor(Math.random() * 1_000_000)
  .toString()
  .padStart(6, '0')}`;

describe('Alumnos rutinas (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenAlumno: string;

  let idAlumnoPropio: number;
  let idAlumnoSinRutinas: number;
  let idAlumnoAjeno: number;

  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];

  let cuerpoEsperado: unknown[];

  const crearEntrenador = async (sufijo: string): Promise<Entrenador> => {
    const entrenador = await dataSource
      .getRepository(Entrenador)
      .save({ nombre: 'E2E', apellido: `Entrenador ${sufijo}` });
    idsEntrenadores.push(entrenador.id);
    return entrenador;
  };

  const crearAlumno = async (
    entrenador: Entrenador,
    sufijo: string,
  ): Promise<Alumno> => {
    const alumno = await dataSource.getRepository(Alumno).save({
      nombre: 'E2E',
      apellido: `Alumno ${sufijo}`,
      dni: `${PREFIJO_DNI}${sufijo}`,
      entrenador,
    });
    idsAlumnos.push(alumno.id);
    return alumno;
  };

  const insertarRutina = async (
    nombre: string,
    alumnoId: number,
    fechaInicio: string | null,
    duracionSemanas: number,
  ): Promise<Rutina> =>
    dataSource.getRepository(Rutina).save({
      alumnoId,
      nombre,
      fechaInicio,
      duracionSemanas,
      estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
    });

  const getRutinas = (alumnoId: string, token?: string) => {
    const pedido = request(app.getHttpServer()).get(
      `/api/alumnos/${alumnoId}/rutinas`,
    );
    return token ? pedido.set('Authorization', `Bearer ${token}`) : pedido;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    const tokenService = app.get(TokenService);

    const entrenadorPropio = await crearEntrenador('1');
    const entrenadorAjeno = await crearEntrenador('2');

    const alumnoPropio = await crearAlumno(entrenadorPropio, '1');
    const alumnoSinRutinas = await crearAlumno(entrenadorPropio, '3');
    const alumnoAjeno = await crearAlumno(entrenadorAjeno, '2');

    idAlumnoPropio = alumnoPropio.id;
    idAlumnoSinRutinas = alumnoSinRutinas.id;
    idAlumnoAjeno = alumnoAjeno.id;

    const hoy = new RelojSistema().hoy();
    const finalizada = await insertarRutina(
      'Finalizada',
      idAlumnoPropio,
      '2000-01-01',
      1,
    );
    const futura = await insertarRutina(
      'Futura',
      idAlumnoPropio,
      '2099-01-01',
      2,
    );
    const vigente = await insertarRutina('Vigente', idAlumnoPropio, hoy, 4);
    const borrador = await insertarRutina(
      'Borrador',
      idAlumnoPropio,
      null,
      4,
    );

    cuerpoEsperado = [
      {
        id: futura.id,
        nombre: 'Futura',
        situacion: 'FUTURA',
        fecha_inicio: '2099-01-01',
        fecha_fin: sumarDias('2099-01-01', 2 * 7 - 1),
      },
      {
        id: vigente.id,
        nombre: 'Vigente',
        situacion: 'VIGENTE',
        fecha_inicio: hoy,
        fecha_fin: sumarDias(hoy, 4 * 7 - 1),
      },
      {
        id: finalizada.id,
        nombre: 'Finalizada',
        situacion: 'FINALIZADA',
        fecha_inicio: '2000-01-01',
        fecha_fin: sumarDias('2000-01-01', 1 * 7 - 1),
      },
      {
        id: borrador.id,
        nombre: 'Borrador',
        situacion: 'BORRADOR',
        fecha_inicio: null,
        fecha_fin: null,
      },
    ];

    // El guard solo verifica el token: no hacen falta cuentas.
    tokenEntrenador = tokenService.firmar({
      sub: 900201,
      rol: 'ENTRENADOR',
      usuario_id: entrenadorPropio.id,
    });
    tokenAlumno = tokenService.firmar({
      sub: 900202,
      rol: 'ALUMNO',
      usuario_id: idAlumnoPropio,
    });
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        await dataSource
          .getRepository(Rutina)
          .delete({ alumnoId: In(idsAlumnos) });
        await dataSource.getRepository(Alumno).delete({ id: In(idsAlumnos) });
        await dataSource
          .getRepository(Entrenador)
          .delete({ id: In(idsEntrenadores) });
      }
    } finally {
      await app?.close();
    }
  });

  it('US-03: devuelve las rutinas con situación, fechas y orden del repositorio', async () => {
    const respuesta = await getRutinas(
      String(idAlumnoPropio),
      tokenEntrenador,
    ).expect(200);

    expect(respuesta.body).toEqual(cuerpoEsperado);
  });

  it.each([
    ['ajeno', () => String(idAlumnoAjeno)],
    ['inexistente', () => '-1'],
    ['no numérico', () => 'abc'],
    ['fuera de rango', () => '99999999999'],
  ])(
    'US-03: un alumno %s responde 403 y no expone rutinas',
    async (_caso, obtenerId) => {
      await getRutinas(obtenerId(), tokenEntrenador)
        .expect(403)
        .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });
    },
  );

  it('US-03: un ALUMNO recibe 403', async () => {
    await getRutinas(String(idAlumnoPropio), tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it('US-03: sin token responde 401', async () => {
    await getRutinas(String(idAlumnoPropio))
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('US-03: un alumno sin rutinas recibe 200 y lista vacía', async () => {
    const respuesta = await getRutinas(
      String(idAlumnoSinRutinas),
      tokenEntrenador,
    ).expect(200);

    expect(respuesta.body).toEqual([]);
  });
});
