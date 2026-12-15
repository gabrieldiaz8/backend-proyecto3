import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { EjercicioBanco } from '../../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
} from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../../src/modules/identidad/infrastructure/security/token.service';
import { RutinaCompletaDto } from '../../src/modules/planificacion/application/dto/rutina-completa.dto';
import {
  MENSAJE_SEMANA_INVALIDA,
  MENSAJE_SIN_SEMANA_SIGUIENTE,
} from '../../src/modules/planificacion/domain/errors/configuracion-semanal.errors';
import {
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_NO_ENCONTRADA,
} from '../../src/modules/planificacion/domain/errors/rutina.errors';
import { Rutina } from '../../src/modules/planificacion/infrastructure/entities/rutina.entity';

jest.setTimeout(30000);

// No numérico, para no chocar con DNIs reales ni de la semilla.
const SUFIJO = Math.floor(Math.random() * 1_000_000)
  .toString()
  .padStart(6, '0');

describe('Copiar una semana a la siguiente (US-08, e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenOtroEntrenador: string;
  let idAlumno: number;
  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];
  const idsBanco: number[] = [];

  const crearEntrenadorConAlumno = async (n: string) => {
    const entrenador = await dataSource
      .getRepository(Entrenador)
      .save({ nombre: 'E2E', apellido: `Copia ${n}` });
    idsEntrenadores.push(entrenador.id);
    const alumno = await dataSource.getRepository(Alumno).save({
      nombre: 'E2E',
      apellido: `Alumno ${n}`,
      dni: `c${SUFIJO}${n}`,
      entrenador,
    });
    idsAlumnos.push(alumno.id);
    return { entrenador, alumno };
  };

  const pedir = (
    metodo: 'get' | 'put' | 'post',
    ruta: string,
    token: string | null = tokenEntrenador,
  ) => {
    const pedido = request(app.getHttpServer())[metodo](`/api${ruta}`);
    return token ? pedido.set('Authorization', `Bearer ${token}`) : pedido;
  };

  const rutaCopiar = (rutinaId: number, semana: number | string) =>
    `/rutinas/${rutinaId}/semanas/${semana}/copiar-a-siguiente`;

  const copiar = (
    rutinaId: number,
    semana: number | string,
    token: string | null = tokenEntrenador,
  ) => pedir('post', rutaCopiar(rutinaId, semana), token);

  const configurarSeries = (
    rutinaId: number,
    ejercicioId: number,
    semana: number,
    repeticiones: number[],
  ) =>
    pedir(
      'put',
      `/rutinas/${rutinaId}/ejercicios/${ejercicioId}/semanas/${semana}`,
    )
      .send({ series: repeticiones.map((valor) => ({ repeticiones: valor })) })
      .expect(200);

  const configurarRir = (
    rutinaId: number,
    semana: number,
    rir: number | null,
  ) =>
    pedir('put', `/rutinas/${rutinaId}/semanas/${semana}/rir`)
      .send({ rir })
      .expect(200);

  // Borrador de 4 semanas con un día y dos ejercicios, armado por la API de
  // US-06. La semana 1 tiene series en los dos y RIR 2; la semana 2 tiene
  // otras series en el primero y RIR 5, para ver que se reemplazan.
  const crearRutinaConfigurada = async () => {
    const rutina = await dataSource.getRepository(Rutina).save({
      alumnoId: idAlumno,
      nombre: 'Fuerza',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
    });
    const dia = await pedir('post', `/rutinas/${rutina.id}/dias`)
      .send({ nombre: 'Día A' })
      .expect(201);
    const diaId = (dia.body as { dia_id: number }).dia_id;
    const ejercicioIds: number[] = [];
    for (const ejercicioBancoId of idsBanco) {
      const ejercicio = await pedir(
        'post',
        `/rutinas/${rutina.id}/dias/${diaId}/ejercicios`,
      )
        .send({ ejercicio_id: ejercicioBancoId })
        .expect(201);
      ejercicioIds.push(
        (ejercicio.body as { ejercicio_rutina_id: number }).ejercicio_rutina_id,
      );
    }
    const [primero, segundo] = ejercicioIds;

    await configurarSeries(rutina.id, primero, 1, [12, 10]);
    await configurarSeries(rutina.id, segundo, 1, [15]);
    await configurarRir(rutina.id, 1, 2);
    await configurarSeries(rutina.id, primero, 2, [5, 5, 5]);
    await configurarRir(rutina.id, 2, 5);

    return { rutinaId: rutina.id, primero, segundo };
  };

  const obtener = async (rutinaId: number) =>
    (await pedir('get', `/rutinas/${rutinaId}`).expect(200))
      .body as RutinaCompletaDto;

  // Lo que hay guardado, para ver que el reemplazo borra de verdad.
  const seriesGuardadas = (ejercicioId: number, semana: number) =>
    dataSource.query<{ id: number; numero: number; repeticiones: number }[]>(
      `SELECT id, numero, repeticiones FROM serie_planificada
       WHERE ejercicio_rutina_id = $1 AND semana = $2 ORDER BY numero`,
      [ejercicioId, semana],
    );

  const semanasGuardadas = (rutinaId: number) =>
    dataSource.query<{ id: number; numero: number; rir: number | null }[]>(
      `SELECT id, numero, rir FROM semana_rutina
       WHERE rutina_id = $1 ORDER BY numero`,
      [rutinaId],
    );

  const borrarRutinas = async () => {
    await dataSource.query(
      `DELETE FROM serie_planificada WHERE ejercicio_rutina_id IN (
         SELECT e.id FROM ejercicio_rutina e
         JOIN dia_entrenamiento d ON d.id = e.dia_id
         JOIN rutina r ON r.id = d.rutina_id WHERE r.alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.query(
      `DELETE FROM semana_rutina WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.query(
      `DELETE FROM ejercicio_rutina WHERE dia_id IN (
         SELECT d.id FROM dia_entrenamiento d
         JOIN rutina r ON r.id = d.rutina_id WHERE r.alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.query(
      `DELETE FROM dia_entrenamiento WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.getRepository(Rutina).delete({ alumnoId: In(idsAlumnos) });
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    const propio = await crearEntrenadorConAlumno('1');
    const ajeno = await crearEntrenadorConAlumno('2');
    idAlumno = propio.alumno.id;

    for (const nombre of ['Sentadilla', 'Press banca']) {
      const ejercicio = await dataSource.getRepository(EjercicioBanco).save({
        nombre: `${nombre} copia E2E ${SUFIJO}`,
        grupoMuscular: 'General',
      });
      idsBanco.push(ejercicio.id);
    }

    // El guard solo verifica el token: no hacen falta cuentas.
    const tokens = app.get(TokenService);
    tokenEntrenador = tokens.firmar({
      sub: 930001,
      rol: 'ENTRENADOR',
      usuario_id: propio.entrenador.id,
    });
    tokenOtroEntrenador = tokens.firmar({
      sub: 930002,
      rol: 'ENTRENADOR',
      usuario_id: ajeno.entrenador.id,
    });
  });

  afterEach(async () => {
    await borrarRutinas();
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        await dataSource
          .getRepository(EjercicioBanco)
          .delete({ id: In(idsBanco) });
        await dataSource.getRepository(Alumno).delete({ id: In(idsAlumnos) });
        await dataSource
          .getRepository(Entrenador)
          .delete({ id: In(idsEntrenadores) });
      }
    } finally {
      await app?.close();
    }
  });

  it('copia series y RIR a la semana siguiente, responde 200 sin cuerpo y el GET lo muestra', async () => {
    const { rutinaId } = await crearRutinaConfigurada();

    const respuesta = await copiar(rutinaId, 1).expect(200);

    expect(respuesta.body).toEqual({});
    const rutina = await obtener(rutinaId);
    expect(rutina.semanas).toEqual([
      { numero: 1, rir: 2 },
      { numero: 2, rir: 2 },
    ]);
    const [primero, segundo] = rutina.dias[0].ejercicios;
    const seriesSemana1 = [
      { numero: 1, repeticiones: 12 },
      { numero: 2, repeticiones: 10 },
    ];
    expect(primero.semanas).toEqual([
      { numero: 1, series: seriesSemana1 },
      { numero: 2, series: seriesSemana1 },
    ]);
    expect(segundo.semanas).toEqual([
      { numero: 1, series: [{ numero: 1, repeticiones: 15 }] },
      { numero: 2, series: [{ numero: 1, repeticiones: 15 }] },
    ]);
  });

  it('reemplaza lo guardado en el destino y repetir la copia deja el mismo estado', async () => {
    const { rutinaId, primero } = await crearRutinaConfigurada();
    const idsAntes = (await seriesGuardadas(primero, 2)).map(({ id }) => id);
    const semanaAntes = (await semanasGuardadas(rutinaId)).find(
      ({ numero }) => numero === 2,
    );

    await copiar(rutinaId, 1).expect(200);
    const despuesDeUna = await seriesGuardadas(primero, 2);
    await copiar(rutinaId, 1).expect(200);

    // Tenía tres series: quedan dos y la tercera se borra de la tabla.
    expect(
      despuesDeUna.map(({ numero, repeticiones }) => [numero, repeticiones]),
    ).toEqual([
      [1, 12],
      [2, 10],
    ]);
    expect(despuesDeUna.map(({ id }) => id)).toEqual(idsAntes.slice(0, 2));
    expect(await seriesGuardadas(primero, 2)).toEqual(despuesDeUna);
    expect(await seriesGuardadas(primero, 1)).toHaveLength(2);
    expect(await semanasGuardadas(rutinaId)).toEqual([
      expect.objectContaining({ numero: 1, rir: 2 }),
      { id: semanaAntes?.id, numero: 2, rir: 2 },
    ]);
  });

  it('un origen sin series ni RIR vacía el destino y conserva la fila de la semana', async () => {
    const { rutinaId, segundo } = await crearRutinaConfigurada();
    await configurarSeries(rutinaId, segundo, 3, [8]);
    await configurarRir(rutinaId, 3, 1);

    // El segundo ejercicio no tiene series en la semana 2, y el RIR 5 se borra
    // para que el origen tampoco tenga RIR.
    await configurarRir(rutinaId, 2, null);
    await copiar(rutinaId, 2).expect(200);

    expect(await seriesGuardadas(segundo, 3)).toEqual([]);
    const semanas = await semanasGuardadas(rutinaId);
    expect(semanas.map(({ numero, rir }) => [numero, rir])).toEqual([
      [1, 2],
      [2, null],
      [3, null],
    ]);
    expect((await obtener(rutinaId)).semanas).toEqual([{ numero: 1, rir: 2 }]);
  });

  describe('errores', () => {
    it('sin token responde 401', async () => {
      const { rutinaId } = await crearRutinaConfigurada();

      await copiar(rutinaId, 1, null)
        .expect(401)
        .expect({ error: ERROR_SESION_REQUERIDA });
    });

    it('con una rutina de un alumno ajeno responde 403 y no copia', async () => {
      const { rutinaId, primero } = await crearRutinaConfigurada();

      await copiar(rutinaId, 1, tokenOtroEntrenador)
        .expect(403)
        .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });

      expect(
        (await seriesGuardadas(primero, 2)).map(
          ({ repeticiones }) => repeticiones,
        ),
      ).toEqual([5, 5, 5]);
      expect((await obtener(rutinaId)).semanas).toEqual([
        { numero: 1, rir: 2 },
        { numero: 2, rir: 5 },
      ]);
    });

    it('desde la última semana responde 422', async () => {
      const { rutinaId } = await crearRutinaConfigurada();

      await copiar(rutinaId, 4)
        .expect(422)
        .expect({ error: MENSAJE_SIN_SEMANA_SIGUIENTE });
    });

    it.each([['0'], ['5'], ['abc'], ['1.5']])(
      'con la semana %s responde 422',
      async (semana) => {
        const { rutinaId } = await crearRutinaConfigurada();

        await copiar(rutinaId, semana)
          .expect(422)
          .expect({ error: MENSAJE_SEMANA_INVALIDA });
      },
    );

    it('con una rutina inexistente responde 404', async () => {
      await copiar(2147483647, 1)
        .expect(404)
        .expect({ error: MENSAJE_RUTINA_NO_ENCONTRADA });
    });

    it('sobre una rutina finalizada responde 422 y no copia (RN-08)', async () => {
      const { rutinaId, primero } = await crearRutinaConfigurada();
      await dataSource.getRepository(Rutina).update(rutinaId, {
        fechaInicio: '2020-01-06',
        estadoPublicacion: 'PUBLICADA',
      });

      await copiar(rutinaId, 1)
        .expect(422)
        .expect({ error: MENSAJE_RUTINA_FINALIZADA });

      expect(
        (await seriesGuardadas(primero, 2)).map(
          ({ repeticiones }) => repeticiones,
        ),
      ).toEqual([5, 5, 5]);
    });
  });
});
