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
  MENSAJE_REPETICIONES_DEMASIADO_ALTAS,
  MENSAJE_REPETICIONES_INVALIDAS,
  MENSAJE_RIR_INVALIDO,
  MENSAJE_SEMANA_INVALIDA,
} from '../../src/modules/planificacion/domain/errors/configuracion-semanal.errors';
import { MENSAJE_EJERCICIO_NO_ENCONTRADO } from '../../src/modules/planificacion/domain/errors/estructura.errors';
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

describe('Series y RIR por semana (US-07, e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenOtroEntrenador: string;
  let idAlumno: number;
  let sentadilla: EjercicioBanco;
  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];

  const crearEntrenadorConAlumno = async (n: string) => {
    const entrenador = await dataSource
      .getRepository(Entrenador)
      .save({ nombre: 'E2E', apellido: `Semanas ${n}` });
    idsEntrenadores.push(entrenador.id);
    const alumno = await dataSource.getRepository(Alumno).save({
      nombre: 'E2E',
      apellido: `Alumno ${n}`,
      dni: `s${SUFIJO}${n}`,
      entrenador,
    });
    idsAlumnos.push(alumno.id);
    return { entrenador, alumno };
  };

  const pedir = (
    metodo: 'get' | 'put',
    ruta: string,
    token: string | null = tokenEntrenador,
  ) => {
    const pedido = request(app.getHttpServer())[metodo](`/api${ruta}`);
    return token ? pedido.set('Authorization', `Bearer ${token}`) : pedido;
  };

  // Borrador de 4 semanas con un día y una sentadilla, armado por la API de
  // US-06. Devuelve los ids de la rutina y del ejercicio de la rutina.
  const crearRutinaConEjercicio = async () => {
    const rutina = await dataSource.getRepository(Rutina).save({
      alumnoId: idAlumno,
      nombre: 'Fuerza',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
    });
    const dia = await request(app.getHttpServer())
      .post(`/api/rutinas/${rutina.id}/dias`)
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .send({ nombre: 'Día A' })
      .expect(201);
    const ejercicio = await request(app.getHttpServer())
      .post(
        `/api/rutinas/${rutina.id}/dias/${(dia.body as { dia_id: number }).dia_id}/ejercicios`,
      )
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .send({ ejercicio_id: sentadilla.id })
      .expect(201);
    return {
      rutinaId: rutina.id,
      ejercicioId: (ejercicio.body as { ejercicio_rutina_id: number })
        .ejercicio_rutina_id,
    };
  };

  const rutaSeries = (
    rutinaId: number,
    ejercicioId: number | string,
    semana: number | string,
  ) => `/rutinas/${rutinaId}/ejercicios/${ejercicioId}/semanas/${semana}`;

  const rutaRir = (rutinaId: number, semana: number | string) =>
    `/rutinas/${rutinaId}/semanas/${semana}/rir`;

  const obtener = async (rutinaId: number) =>
    (await pedir('get', `/rutinas/${rutinaId}`).expect(200))
      .body as RutinaCompletaDto;

  const semanasDelEjercicio = async (rutinaId: number) =>
    (await obtener(rutinaId)).dias[0].ejercicios[0].semanas;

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

    sentadilla = await dataSource.getRepository(EjercicioBanco).save({
      nombre: `Sentadilla semanas E2E ${SUFIJO}`,
      grupoMuscular: 'Piernas',
    });

    // El guard solo verifica el token: no hacen falta cuentas.
    const tokens = app.get(TokenService);
    tokenEntrenador = tokens.firmar({
      sub: 920001,
      rol: 'ENTRENADOR',
      usuario_id: propio.entrenador.id,
    });
    tokenOtroEntrenador = tokens.firmar({
      sub: 920002,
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
          .delete({ id: sentadilla?.id });
        await dataSource.getRepository(Alumno).delete({ id: In(idsAlumnos) });
        await dataSource
          .getRepository(Entrenador)
          .delete({ id: In(idsEntrenadores) });
      }
    } finally {
      await app?.close();
    }
  });

  it('configura series y RIR y el GET los devuelve con la forma del ejemplo 5.6', async () => {
    const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();

    const series = await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
      .send({ series: [{ repeticiones: 12 }, { repeticiones: 10 }] })
      .expect(200);
    const rir = await pedir('put', rutaRir(rutinaId, 1))
      .send({ rir: 2 })
      .expect(200);
    await pedir('put', rutaSeries(rutinaId, ejercicioId, 3))
      .send({ series: [{ repeticiones: 8 }] })
      .expect(200);

    expect(series.body).toEqual({});
    expect(rir.body).toEqual({});
    const rutina = await obtener(rutinaId);
    expect(rutina.semanas).toEqual([{ numero: 1, rir: 2 }]);
    expect(rutina.dias[0].ejercicios[0].semanas).toEqual([
      {
        numero: 1,
        series: [
          { numero: 1, repeticiones: 12 },
          { numero: 2, repeticiones: 10 },
        ],
      },
      { numero: 3, series: [{ numero: 1, repeticiones: 8 }] },
    ]);
  });

  it('reemplaza las series de la semana, ignora un peso y repetir el envío no cambia nada', async () => {
    const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();
    await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
      .send({ series: [{ repeticiones: 12 }, { repeticiones: 10 }] })
      .expect(200);

    for (let vez = 0; vez < 2; vez++) {
      await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
        .send({ series: [{ repeticiones: 15, peso: 80 }] })
        .expect(200);
    }

    expect(await semanasDelEjercicio(rutinaId)).toEqual([
      { numero: 1, series: [{ numero: 1, repeticiones: 15 }] },
    ]);
  });

  it('una lista vacía deja la semana sin series y null borra el RIR', async () => {
    const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();
    await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
      .send({ series: [{ repeticiones: 12 }] })
      .expect(200);
    await pedir('put', rutaRir(rutinaId, 1)).send({ rir: 2 }).expect(200);

    await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
      .send({ series: [] })
      .expect(200);
    await pedir('put', rutaRir(rutinaId, 1)).send({ rir: null }).expect(200);

    const rutina = await obtener(rutinaId);
    expect(rutina.semanas).toEqual([]);
    expect(rutina.dias[0].ejercicios[0].semanas).toEqual([]);
  });

  describe('errores', () => {
    it.each([
      ['las series', 'series'],
      ['el RIR', 'rir'],
    ] as const)('sin token, %s responde 401', async (_caso, endpoint) => {
      const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();
      const ruta =
        endpoint === 'series'
          ? rutaSeries(rutinaId, ejercicioId, 1)
          : rutaRir(rutinaId, 1);

      await pedir('put', ruta, null)
        .send({ series: [], rir: 1 })
        .expect(401)
        .expect({ error: ERROR_SESION_REQUERIDA });
    });

    it.each([
      ['las series', 'series'],
      ['el RIR', 'rir'],
    ] as const)(
      'con una rutina de un alumno ajeno, %s responde 403 y no guarda',
      async (_caso, endpoint) => {
        const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();
        const ruta =
          endpoint === 'series'
            ? rutaSeries(rutinaId, ejercicioId, 1)
            : rutaRir(rutinaId, 1);

        await pedir('put', ruta, tokenOtroEntrenador)
          .send({ series: [{ repeticiones: 10 }], rir: 1 })
          .expect(403)
          .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });

        const rutina = await obtener(rutinaId);
        expect(rutina.semanas).toEqual([]);
        expect(rutina.dias[0].ejercicios[0].semanas).toEqual([]);
      },
    );

    it.each([
      ['0', [{ repeticiones: 0 }], MENSAJE_REPETICIONES_INVALIDAS],
      ['ausentes', [{}], MENSAJE_REPETICIONES_INVALIDAS],
      ['decimales', [{ repeticiones: 8.5 }], MENSAJE_REPETICIONES_INVALIDAS],
      [
        'mayores a 1000',
        [{ repeticiones: 1001 }],
        MENSAJE_REPETICIONES_DEMASIADO_ALTAS,
      ],
    ])(
      'con repeticiones %s responde 422 y no guarda',
      async (_caso, series, mensaje) => {
        const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();

        await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
          .send({ series: [{ repeticiones: 10 }, ...series] })
          .expect(422)
          .expect({ error: mensaje });

        expect(await semanasDelEjercicio(rutinaId)).toEqual([]);
      },
    );

    it.each([['-1'], ['1.5'], ['"2"']])(
      'con RIR %s responde 422',
      async (rir) => {
        const { rutinaId } = await crearRutinaConEjercicio();

        await pedir('put', rutaRir(rutinaId, 1))
          .set('Content-Type', 'application/json')
          .send(`{ "rir": ${rir} }`)
          .expect(422)
          .expect({ error: MENSAJE_RIR_INVALIDO });
      },
    );

    it.each([['0'], ['5'], ['abc'], ['1.5']])(
      'con la semana %s responde 422',
      async (semana) => {
        const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();

        await pedir('put', rutaSeries(rutinaId, ejercicioId, semana))
          .send({ series: [{ repeticiones: 10 }] })
          .expect(422)
          .expect({ error: MENSAJE_SEMANA_INVALIDA });
        await pedir('put', rutaRir(rutinaId, semana))
          .send({ rir: 1 })
          .expect(422)
          .expect({ error: MENSAJE_SEMANA_INVALIDA });
      },
    );

    it.each([['99999'], ['abc'], ['2147483648']])(
      'con el ejercicio %s responde 404',
      async (ejercicio) => {
        const { rutinaId } = await crearRutinaConEjercicio();

        await pedir('put', rutaSeries(rutinaId, ejercicio, 1))
          .send({ series: [{ repeticiones: 10 }] })
          .expect(404)
          .expect({ error: MENSAJE_EJERCICIO_NO_ENCONTRADO });
      },
    );

    it('con una rutina inexistente responde 404', async () => {
      await pedir('put', rutaRir(2147483647, 1))
        .send({ rir: 1 })
        .expect(404)
        .expect({ error: MENSAJE_RUTINA_NO_ENCONTRADA });
    });

    it('sobre una rutina finalizada responde 422 y no guarda (RN-08)', async () => {
      const { rutinaId, ejercicioId } = await crearRutinaConEjercicio();
      await dataSource.getRepository(Rutina).update(rutinaId, {
        fechaInicio: '2020-01-06',
        duracionSemanas: 1,
        estadoPublicacion: 'PUBLICADA',
      });

      await pedir('put', rutaSeries(rutinaId, ejercicioId, 1))
        .send({ series: [{ repeticiones: 10 }] })
        .expect(422)
        .expect({ error: MENSAJE_RUTINA_FINALIZADA });
      await pedir('put', rutaRir(rutinaId, 1))
        .send({ rir: 1 })
        .expect(422)
        .expect({ error: MENSAJE_RUTINA_FINALIZADA });

      const rutina = await obtener(rutinaId);
      expect(rutina.situacion).toBe('FINALIZADA');
      expect(rutina.semanas).toEqual([]);
      expect(rutina.dias[0].ejercicios[0].semanas).toEqual([]);
    });
  });
});
