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

  it('reemplaza el máximo tras corregir por HTTP sin duplicar el registro ni cambiar el plan copiado', async () => {
    const {
      correccion: { rutinaId, diaId, ejercicioRutinaId },
      hoy: fecha,
      sentadillaId,
    } = fixtures;
    const alumno = 'alumnoCorreccion';
    const ejercicio = { id: sentadillaId, nombre: 'Sentadilla' };
    const plan = {
      semana: 1,
      rir: 2,
      series: [
        { numero: 1, repeticiones: 10 },
        { numero: 2, repeticiones: 8 },
      ],
    };
    const dia = { id: diaId, nombre: 'Fuerza' };
    const ejercicioRegistrado = {
      ejercicio_rutina_id: ejercicioRutinaId,
      ejercicio,
      observacion: null,
      plan,
    };
    const abrir = () =>
      http
        .get(REGISTROS + '/abrir')
        .query({ dia_id: diaId, fecha })
        .auth(fixtures.tokens[alumno], { type: 'bearer' });
    const seriesConMaximo = (peso: number) => [
      { numero: 1, peso, repeticiones: 8 },
      { numero: 2, peso: 30, repeticiones: 6 },
    ];
    const guardar = (peso: number) =>
      http
        .put(REGISTROS)
        .auth(fixtures.tokens[alumno], { type: 'bearer' })
        .send({
          dia_id: diaId,
          fecha,
          ejercicios: [
            {
              ejercicio_rutina_id: ejercicioRutinaId,
              series: seriesConMaximo(peso),
            },
          ],
        });

    await abrir().expect(200, {
      registro_id: null,
      dia,
      fecha,
      observacion_general: null,
      ejercicios: [{ ...ejercicioRegistrado, ultima_carga: null, series: [] }],
    });

    const alta = await guardar(60).expect(201);
    const cuerpo: unknown = alta.body;
    if (
      typeof cuerpo !== 'object' ||
      cuerpo === null ||
      !('registro_id' in cuerpo) ||
      typeof cuerpo.registro_id !== 'number'
    ) {
      throw new Error('El alta no devolvió un identificador de registro.');
    }
    const id = cuerpo.registro_id;
    expect(cuerpo).toEqual({
      registro_id: id,
      creado: true,
      ejercicios_omitidos: [],
    });

    const rutinaNombre = 'Rutina de corrección';
    const historial = [
      { id, fecha, dia_nombre: dia.nombre, rutina_nombre: rutinaNombre },
    ];
    const comprobarLecturas = async (pesoMaximo: number) => {
      await consultar(alumno).expect(200, historial);
      await consultar(alumno, REGISTROS + '/' + id).expect(200, {
        id,
        dia,
        fecha,
        rutina_nombre: rutinaNombre,
        observacion_general: null,
        ejercicios: [
          { ...ejercicioRegistrado, series: seriesConMaximo(pesoMaximo) },
        ],
      });
      await consultar(alumno, '/api/progresion', {
        ejercicio_id: ejercicio.id,
      }).expect(200, {
        ejercicio,
        puntos: [{ fecha, peso_maximo: pesoMaximo }],
      });
    };

    await comprobarLecturas(60);

    // Cambiar el plan vigente permite detectar si el PUT vuelve a copiarlo.
    await http
      .put(`/api/rutinas/${rutinaId}/ejercicios/${ejercicioRutinaId}/semanas/1`)
      .auth(fixtures.tokens.entrenadorA, { type: 'bearer' })
      .send({ series: [{ repeticiones: 5 }] })
      .expect(200);
    await guardar(40).expect(200, {
      registro_id: id,
      creado: false,
      ejercicios_omitidos: [],
    });
    await comprobarLecturas(40);
  });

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
