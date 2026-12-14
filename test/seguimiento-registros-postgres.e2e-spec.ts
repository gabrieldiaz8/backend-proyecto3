import request from 'supertest';
import { iniciarAppSeguimiento } from './seguimiento-postgres.app';
import { prepararFixturesHistorial } from './seguimiento-registros-postgres.fixtures';

// Usa el mismo contrato de aislamiento que seguimiento-postgres.e2e-spec.ts.
// Habilitar SEGUIMIENTO_TEST_ENABLED=true y configurar SEGUIMIENTO_TEST_PORT,
// SEGUIMIENTO_TEST_PASSWORD y SEGUIMIENTO_TEST_CLUSTER para un clúster PostgreSQL 16
// descartable, nuevo y dedicado a esta ejecución. El inicializador verifica el
// destino antes de sincronizar. Ejecutar cada suite sobre un clúster nuevo:
// npm run test:e2e -- --runInBand --runTestsByPath test/seguimiento-registros-postgres.e2e-spec.ts
const describirPostgres =
  process.env.SEGUIMIENTO_TEST_ENABLED === 'true' ? describe : describe.skip;
const REGISTROS = '/api/registros';

describirPostgres('Historial y detalle con AppModule y PostgreSQL 16', () => {
  let servidor: Awaited<ReturnType<typeof iniciarAppSeguimiento>> | undefined;
  let http: ReturnType<typeof request>;
  let fixtures: Awaited<ReturnType<typeof prepararFixturesHistorial>>;

  beforeAll(async () => {
    servidor = await iniciarAppSeguimiento();
    try {
      http = request(servidor.app.getHttpServer());
      fixtures = await prepararFixturesHistorial(servidor.app);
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
    ruta: string = REGISTROS,
    parametros: Record<string, number> = {},
  ) {
    return http
      .get(ruta)
      .query(parametros)
      .auth(fixtures.tokens[usuario], { type: 'bearer' });
  }

  it('US-18 lista el historial propio por fecha e id descendentes, incluso para días retirados y rutinas finalizadas', async () => {
    const {
      reciente,
      circuito,
      fuerza,
      historico,
      anterior,
      rutinaActual,
      hoy,
    } = fixtures;
    expect(anterior.situacion(hoy)).toBe('FINALIZADA');
    expect(anterior.situacion(historico.fecha)).toBe('VIGENTE');
    expect(rutinaActual.situacion(hoy)).toBe('VIGENTE');
    expect(
      rutinaActual.todosLosDias.find(({ id }) => id === fixtures.diaCircuitoId)
        ?.eliminado,
    ).toBe(true);

    await consultar('alumnoA').expect(200, [
      { ...reciente, dia_nombre: 'Fuerza', rutina_nombre: 'Fuerza vigente' },
      {
        ...circuito,
        dia_nombre: 'Circuito retirado',
        rutina_nombre: 'Fuerza vigente',
      },
      { ...fuerza, dia_nombre: 'Fuerza', rutina_nombre: 'Fuerza vigente' },
      { ...historico, dia_nombre: 'Base', rutina_nombre: 'Base finalizada' },
    ]);
  });

  it('US-18 ignora alumno_id y devuelve al alumno sin registros únicamente su historial vacío', async () => {
    const propio = await consultar('alumnoA').expect(200);
    expect(propio.body).toHaveLength(4);
    await consultar('alumnoA', REGISTROS, {
      alumno_id: fixtures.alumnoBId,
    }).expect(200, propio.body);
    await consultar('alumnoB').expect(200, []);
    await consultar('alumnoB', REGISTROS, {
      alumno_id: fixtures.alumnoAId,
    }).expect(200, []);
  });

  it('US-19 devuelve al entrenador asociado el mismo historial ordenado que al alumno y admite el historial vacío', async () => {
    const propio = await consultar('alumnoA').expect(200);
    expect(propio.body).toHaveLength(4);
    await consultar('entrenadorA', REGISTROS, {
      alumno_id: fixtures.alumnoAId,
    }).expect(200, propio.body);
    await consultar('entrenadorA', REGISTROS, {
      alumno_id: fixtures.alumnoBId,
    }).expect(200, []);
  });

  it('US-19 responde 403 al entrenador ajeno sin devolver registros', async () => {
    await consultar('entrenadorB', REGISTROS, {
      alumno_id: fixtures.alumnoAId,
    }).expect(403, {
      error: 'No tenés acceso a este alumno.',
    });
  });

  it('US-19 exige alumno_id al entrenador y rechaza un identificador inválido', async () => {
    await consultar('entrenadorA').expect(422, {
      error: 'Tenés que indicar el alumno.',
    });
    await consultar('entrenadorA', REGISTROS, { alumno_id: 0 }).expect(422, {
      error: 'Revisá los datos enviados.',
    });
  });

  it('US-20 devuelve a ambos usuarios autorizados el plan copiado, las observaciones y la carga, incluyendo el ejercicio retirado', async () => {
    const {
      alumnoBId,
      fuerza,
      diaFuerzaId,
      rutinaActual,
      sentadillaId,
      sentadillaRutinaId,
      remoId,
      remoRutinaId,
    } = fixtures;
    const diaActual = rutinaActual.dias.find(({ id }) => id === diaFuerzaId);
    expect(rutinaActual.rirDeSemana(2)).toBe(4);
    expect(
      diaActual?.ejercicios
        .find(({ id }) => id === sentadillaRutinaId)
        ?.seriesDeSemana(2),
    ).toEqual([{ numero: 1, repeticiones: 6 }]);
    expect(
      diaActual?.todosLosEjercicios.find(({ id }) => id === remoRutinaId)
        ?.eliminado,
    ).toBe(true);
    expect(diaActual?.ejercicios.map(({ id }) => id)).toEqual([
      sentadillaRutinaId,
    ]);

    const ruta = REGISTROS + '/' + fuerza.id;
    const propietario = await consultar('alumnoA', ruta, {
      alumno_id: alumnoBId,
    }).expect(200, {
      ...fuerza,
      dia: { id: diaFuerzaId, nombre: 'Fuerza' },
      rutina_nombre: 'Fuerza vigente',
      observacion_general: 'Entrenamiento sin molestias.',
      ejercicios: [
        {
          ejercicio_rutina_id: sentadillaRutinaId,
          ejercicio: { id: sentadillaId, nombre: 'Sentadilla' },
          observacion: 'Controlar la bajada.',
          plan: {
            semana: 2,
            rir: 2,
            series: [
              { numero: 1, repeticiones: 10 },
              { numero: 2, repeticiones: 10 },
            ],
          },
          series: [
            { numero: 1, peso: 0, repeticiones: null },
            { numero: 2, peso: null, repeticiones: 7 },
            { numero: 3, peso: 22.5, repeticiones: 8 },
          ],
        },
        {
          ejercicio_rutina_id: remoRutinaId,
          ejercicio: { id: remoId, nombre: 'Remo' },
          observacion: null,
          plan: {
            semana: 2,
            rir: 2,
            series: [{ numero: 1, repeticiones: 12 }],
          },
          series: [{ numero: 1, peso: 10, repeticiones: 9 }],
        },
      ],
    });
    await consultar('entrenadorA', ruta, { alumno_id: alumnoBId }).expect(
      200,
      propietario.body,
    );
  });

  it('US-20 recupera el nombre actual de un día retirado también en el detalle', async () => {
    const { circuito, diaCircuitoId } = fixtures;
    const respuesta = await consultar(
      'alumnoA',
      REGISTROS + '/' + circuito.id,
    ).expect(200);
    expect(respuesta.body).toMatchObject({
      ...circuito,
      dia: { id: diaCircuitoId, nombre: 'Circuito retirado' },
      rutina_nombre: 'Fuerza vigente',
    });
  });

  it('US-20 rechaza accesos ajenos aunque el cliente indique otro alumno', async () => {
    const ruta = REGISTROS + '/' + fixtures.fuerza.id;
    const error = { error: 'No tenés acceso a este alumno.' };
    await consultar('alumnoB', ruta, { alumno_id: fixtures.alumnoAId }).expect(
      403,
      error,
    );
    await consultar('entrenadorB', ruta, {
      alumno_id: fixtures.alumnoBId,
    }).expect(403, error);
  });

  it('US-20 distingue un registro inexistente de un identificador inválido', async () => {
    await consultar('alumnoA', REGISTROS + '/999999').expect(404, {
      error: 'El registro no existe.',
    });
    await consultar('alumnoA', REGISTROS + '/0').expect(422, {
      error: 'Revisá los datos enviados.',
    });
  });

  it('exige autenticación tanto para el historial como para el detalle', async () => {
    const error = { error: 'Tenés que iniciar sesión.' };
    await http.get(REGISTROS).expect(401, error);
    await http.get(REGISTROS + '/' + fixtures.fuerza.id).expect(401, error);
  });
});
