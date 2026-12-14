import request from 'supertest';
import { iniciarAppSeguimiento } from './seguimiento-postgres.app';
import { prepararFixturesSeguimiento } from './seguimiento-postgres.fixtures';

// Requiere un clúster PostgreSQL 16 descartable en 127.0.0.1, con puerto dedicado,
// base y usuario seguimiento_e51_test, esquema public vacío y clave temporal.
// Configurar cluster_name con seguimiento_e51_ seguido de 32 caracteres hexadecimales
// nuevos para cada clúster. Pasar el mismo valor en SEGUIMIENTO_TEST_CLUSTER, el
// puerto en SEGUIMIENTO_TEST_PORT y la clave en SEGUIMIENTO_TEST_PASSWORD (24 o más
// caracteres). Con SEGUIMIENTO_TEST_ENABLED=true, ejecutar:
// npm run test:e2e -- --runInBand --runTestsByPath test/seguimiento-postgres.e2e-spec.ts
// La prueba sincroniza el esquema después de verificar el destino. Quien aprovisione
// la instancia debe eliminarla al terminar, incluso si Jest devuelve un error.
const describirPostgres =
  process.env.SEGUIMIENTO_TEST_ENABLED === 'true' ? describe : describe.skip;

const EJERCICIOS = '/api/progresion/ejercicios';
const PROGRESION = '/api/progresion';

describirPostgres('Progresión con AppModule y PostgreSQL 16', () => {
  let servidor: Awaited<ReturnType<typeof iniciarAppSeguimiento>> | undefined;
  let http: ReturnType<typeof request>;
  let fixtures: Awaited<ReturnType<typeof prepararFixturesSeguimiento>>;

  beforeAll(async () => {
    servidor = await iniciarAppSeguimiento();
    try {
      http = request(servidor.app.getHttpServer());
      fixtures = await prepararFixturesSeguimiento(servidor.app);
    } catch (error) {
      await servidor.cerrar();
      servidor = undefined;
      throw error;
    }
  }, 30_000);

  afterAll(async () => {
    await servidor?.cerrar();
  });

  function consultar(
    usuario: keyof typeof fixtures.tokens,
    ruta: string,
    parametros: Record<string, number> = {},
  ) {
    return http
      .get(ruta)
      .query(parametros)
      .auth(fixtures.tokens[usuario], { type: 'bearer' });
  }

  it('US-21 lista los ejercicios propios sin duplicados e incluye el peso cero', async () => {
    const { remo, sentadilla } = fixtures;
    await consultar('alumnoA', EJERCICIOS).expect(200, [
      { ejercicio_id: remo.id, nombre: 'Remo' },
      { ejercicio_id: sentadilla.id, nombre: 'Sentadilla' },
    ]);
  });

  it('US-21 toma el máximo por fecha de los dos días, omite nulos y ordena los puntos', async () => {
    const { sentadilla } = fixtures;
    await consultar('alumnoA', PROGRESION, {
      ejercicio_id: sentadilla.id,
    }).expect(200, {
      ejercicio: { id: sentadilla.id, nombre: 'Sentadilla' },
      puntos: [
        { fecha: '2026-06-01', peso_maximo: 22.5 },
        { fecha: '2026-06-03', peso_maximo: 0 },
        { fecha: '2026-06-08', peso_maximo: 25 },
      ],
    });
  });

  it('US-21 devuelve el único punto cuando el único peso del ejercicio es cero', async () => {
    const { remo } = fixtures;
    await consultar('alumnoA', PROGRESION, { ejercicio_id: remo.id }).expect(
      200,
      {
        ejercicio: { id: remo.id, nombre: 'Remo' },
        puntos: [{ fecha: '2026-06-01', peso_maximo: 0 }],
      },
    );
  });

  it('US-21 devuelve puntos vacíos para ejercicios con pesos nulos o sin registros', async () => {
    for (const { id, nombre } of [fixtures.plancha, fixtures.press]) {
      await consultar('alumnoA', PROGRESION, { ejercicio_id: id }).expect(200, {
        ejercicio: { id, nombre },
        puntos: [],
      });
    }
  });

  it('US-21 devuelve un listado vacío para el alumno sin cargas', async () => {
    await consultar('alumnoB', EJERCICIOS).expect(200, []);
  });

  it('US-21 usa la identidad del alumno autenticado aunque envíe otro alumno_id', async () => {
    const { alumnoA, alumnoB, sentadilla } = fixtures;
    const propio = await consultar('alumnoA', EJERCICIOS).expect(200);
    await consultar('alumnoA', EJERCICIOS, { alumno_id: alumnoB.id }).expect(
      200,
      propio.body,
    );
    await consultar('alumnoB', PROGRESION, {
      alumno_id: alumnoA.id,
      ejercicio_id: sentadilla.id,
    }).expect(200, {
      ejercicio: { id: sentadilla.id, nombre: 'Sentadilla' },
      puntos: [],
    });
  });

  it('US-22 devuelve al entrenador autorizado los mismos datos que al alumno', async () => {
    const { alumnoA, sentadilla } = fixtures;
    const listado = await consultar('alumnoA', EJERCICIOS).expect(200);
    await consultar('entrenadorA', EJERCICIOS, {
      alumno_id: alumnoA.id,
    }).expect(200, listado.body);

    const consulta = { ejercicio_id: sentadilla.id };
    const progresion = await consultar('alumnoA', PROGRESION, consulta).expect(
      200,
    );
    await consultar('entrenadorA', PROGRESION, {
      ...consulta,
      alumno_id: alumnoA.id,
    }).expect(200, progresion.body);
  });

  it('US-22 bloquea las dos consultas del entrenador ajeno sin devolver datos', async () => {
    const { alumnoA, sentadilla } = fixtures;
    const error = { error: 'No tenés acceso a este alumno.' };
    await consultar('entrenadorB', EJERCICIOS, {
      alumno_id: alumnoA.id,
    }).expect(403, error);
    await consultar('entrenadorB', PROGRESION, {
      alumno_id: alumnoA.id,
      ejercicio_id: sentadilla.id,
    }).expect(403, error);
  });

  it('US-22 exige alumno_id en las dos consultas del entrenador', async () => {
    const error = { error: 'Tenés que indicar el alumno.' };
    await consultar('entrenadorA', EJERCICIOS).expect(422, error);
    await consultar('entrenadorA', PROGRESION, {
      ejercicio_id: fixtures.sentadilla.id,
    }).expect(422, error);
  });

  it('US-22 devuelve listado y puntos vacíos para un alumno autorizado sin cargas', async () => {
    const { alumnoB, sentadilla } = fixtures;
    await consultar('entrenadorA', EJERCICIOS, {
      alumno_id: alumnoB.id,
    }).expect(200, []);
    await consultar('entrenadorA', PROGRESION, {
      alumno_id: alumnoB.id,
      ejercicio_id: sentadilla.id,
    }).expect(200, {
      ejercicio: { id: sentadilla.id, nombre: 'Sentadilla' },
      puntos: [],
    });
  });

  it('aplica autenticación en los dos endpoints', async () => {
    const error = { error: 'Tenés que iniciar sesión.' };
    await http.get(EJERCICIOS).expect(401, error);
    await http
      .get(PROGRESION)
      .query({ ejercicio_id: fixtures.sentadilla.id })
      .expect(401, error);
  });

  it('rechaza un ejercicio_id ausente e identificadores inválidos', async () => {
    const error = { error: 'Revisá los datos enviados.' };
    await consultar('alumnoA', PROGRESION).expect(422, error);
    await consultar('alumnoA', PROGRESION, { ejercicio_id: 0 }).expect(
      422,
      error,
    );
    await consultar('entrenadorA', EJERCICIOS, { alumno_id: -1 }).expect(
      422,
      error,
    );
  });

  it('responde 404 para un ejercicio inexistente', async () => {
    await consultar('alumnoA', PROGRESION, { ejercicio_id: 999_999 }).expect(
      404,
      {
        error: 'El ejercicio no existe en el banco.',
      },
    );
  });
});
