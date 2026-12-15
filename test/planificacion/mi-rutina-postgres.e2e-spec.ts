import request from 'supertest';
import { Reloj, RelojSistema } from '../../src/modules/common/domain/reloj';
import type { MiRutinaResponseDto } from '../../src/modules/planificacion/presentation/dto/mi-rutina-response.dto';
import { prepararFixturesMiRutina } from './mi-rutina-postgres.fixtures';
import { iniciarAppSeguimiento } from '../seguimiento/seguimiento-postgres.app';

// Requiere SEGUIMIENTO_TEST_ENABLED=true y un clúster nuevo, como las otras
// integraciones PostgreSQL. Arranque, sincronización y cierre son compartidos.
const describirPostgres =
  process.env.SEGUIMIENTO_TEST_ENABLED === 'true' ? describe : describe.skip;
const RUTA = '/api/mi-rutina';

function series(...repeticiones: number[]) {
  return repeticiones.map((cantidad, indice) => ({
    numero: indice + 1,
    repeticiones: cantidad,
  }));
}

describirPostgres('Mi rutina con AppModule y PostgreSQL 16', () => {
  let servidor: Awaited<ReturnType<typeof iniciarAppSeguimiento>> | undefined;
  let http: ReturnType<typeof request>;
  let reloj: Reloj;
  let fixtures: Awaited<ReturnType<typeof prepararFixturesMiRutina>>;

  beforeAll(async () => {
    servidor = await iniciarAppSeguimiento();
    try {
      reloj = servidor.app.get(Reloj);
      http = request(servidor.app.getHttpServer());
      fixtures = await prepararFixturesMiRutina(servidor.app);
    } catch (error) {
      await servidor.cerrar();
      servidor = undefined;
      throw error;
    }
  }, 30_000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await servidor?.cerrar();
  });

  function consultar(
    usuario: keyof typeof fixtures.tokens = 'alumnoA',
    parametros: Record<string, number> = {},
  ) {
    return http
      .get(RUTA)
      .query(parametros)
      .auth(fixtures.tokens[usuario], { type: 'bearer' });
  }

  function fijarFecha(fecha: string) {
    jest.spyOn(reloj, 'hoy').mockReturnValue(fecha);
  }

  it.each(['2026-05-03', '2026-06-01', '2026-06-17'])(
    'excluye futuras, finalizadas y borradores cuando no hay vigente el %s',
    async (fecha) => {
      fijarFecha(fecha);
      const respuesta = await consultar().expect(200, { rutina: null });
      if (fecha === '2026-06-01') {
        process.stdout.write(
          `US-12 HTTP ${fecha} GET ${RUTA} ${respuesta.status} ${respuesta.text}\n`,
        );
      }
    },
  );

  it.each([
    { fecha: '2026-05-04', semana: 1 },
    { fecha: '2026-05-31', semana: 4 },
  ])(
    'incluye el límite $fecha del primer período',
    async ({ fecha, semana }) => {
      fijarFecha(fecha);
      const respuesta = await consultar().expect(200);
      expect(respuesta.body).toMatchObject({
        rutina: {
          id: fixtures.principalId,
          fecha_inicio: '2026-05-04',
          fecha_fin: '2026-05-31',
          semana_actual: semana,
        },
      });
    },
  );

  it('respeta exactamente el DTO HTTP, el orden y las bajas lógicas', async () => {
    const { dias, ejercicios, banco } = fixtures;
    fijarFecha('2026-05-11');
    const sentadilla = {
      id: banco.sentadilla,
      nombre: 'Sentadilla',
      grupo_muscular: 'Piernas',
    };
    expect(dias.fuerza).toBeGreaterThan(dias.tecnica);
    expect(ejercicios.sentadillaFuerza).toBeGreaterThan(ejercicios.remoFuerza);
    const esperado: MiRutinaResponseDto = {
      rutina: {
        id: fixtures.principalId,
        nombre: 'Fuerza de base',
        descripcion: 'Control técnico antes de subir la carga.',
        fecha_inicio: '2026-05-04',
        fecha_fin: '2026-05-31',
        duracion_semanas: 4,
        semana_actual: 2,
        rir: 2,
        dias: [
          {
            id: dias.fuerza,
            nombre: 'Fuerza',
            orden: 1,
            ejercicios: [
              {
                ejercicio_rutina_id: ejercicios.sentadillaFuerza,
                ejercicio: sentadilla,
                orden: 1,
                descanso_segundos: 90,
                indicaciones: 'Controlar la bajada.',
                series: series(10, 10, 10),
              },
              {
                ejercicio_rutina_id: ejercicios.remoFuerza,
                ejercicio: {
                  id: banco.remo,
                  nombre: 'Remo',
                  grupo_muscular: 'Espalda',
                },
                orden: 2,
                descanso_segundos: null,
                indicaciones: null,
                series: series(12, 9),
              },
            ],
          },
          {
            id: dias.tecnica,
            nombre: 'Técnica',
            orden: 2,
            ejercicios: [
              {
                ejercicio_rutina_id: ejercicios.sentadillaTecnica,
                ejercicio: sentadilla,
                orden: 1,
                descanso_segundos: null,
                indicaciones: null,
                series: [],
              },
            ],
          },
        ],
      },
    };
    const respuesta = await consultar().expect(200, esperado);
    process.stdout.write(
      `US-12 HTTP 2026-05-11 GET ${RUTA} ${respuesta.status} ${respuesta.text}\n`,
    );
  });

  it('proyecta sólo la semana consultada y conserva el RIR cero y los datos sin series', async () => {
    const fechas = [
      { fecha: '2026-05-04', semana: 1, rir: 3, plan: series(12, 12, 12) },
      { fecha: '2026-05-11', semana: 2, rir: 2, plan: series(10, 10, 10) },
      { fecha: '2026-05-18', semana: 3, rir: 0, plan: series(8, 8, 8, 8) },
      { fecha: '2026-05-25', semana: 4, rir: null, plan: [] },
    ];

    for (const { fecha, semana, rir, plan } of fechas) {
      fijarFecha(fecha);
      const respuesta = await consultar().expect(200);
      expect(respuesta.body).toMatchObject({
        rutina: {
          id: fixtures.principalId,
          semana_actual: semana,
          rir,
          dias: [
            {
              id: fixtures.dias.fuerza,
              ejercicios: [
                {
                  ejercicio_rutina_id: fixtures.ejercicios.sentadillaFuerza,
                  ejercicio: {
                    id: fixtures.banco.sentadilla,
                    nombre: 'Sentadilla',
                    grupo_muscular: 'Piernas',
                  },
                  descanso_segundos: 90,
                  indicaciones: 'Controlar la bajada.',
                  series: plan,
                },
                { series: semana === 2 ? series(12, 9) : [] },
              ],
            },
            { id: fixtures.dias.tecnica, ejercicios: [{ series: [] }] },
          ],
        },
      });
    }
  });

  it.each([
    { fecha: '2026-06-03', semana: 1, rir: null, plan: series(7, 5) },
    { fecha: '2026-06-10', semana: 2, rir: 1, plan: [] },
  ])(
    'selecciona el siguiente ciclo el $fecha y proyecta series y RIR por separado',
    async ({ fecha, semana, rir, plan }) => {
      fijarFecha(fecha);
      await consultar().expect(200, {
        rutina: {
          id: fixtures.siguienteId,
          nombre: 'Siguiente ciclo',
          descripcion: null,
          fecha_inicio: '2026-06-03',
          fecha_fin: '2026-06-16',
          duracion_semanas: 2,
          semana_actual: semana,
          rir,
          dias: [
            {
              id: fixtures.dias.siguiente,
              nombre: 'Continuidad',
              orden: 1,
              ejercicios: [
                {
                  ejercicio_rutina_id: fixtures.ejercicios.pressSiguiente,
                  ejercicio: {
                    id: fixtures.banco.press,
                    nombre: 'Press',
                    grupo_muscular: 'Pecho',
                  },
                  orden: 1,
                  descanso_segundos: null,
                  indicaciones: null,
                  series: plan,
                },
              ],
            },
          ],
        },
      } satisfies MiRutinaResponseDto);
    },
  );

  it('recupera de PostgreSQL semanas y series, además de los elementos con baja lógica', async () => {
    const { rutinas, principalId, borradorId, dias, ejercicios } = fixtures;
    const persistida = await rutinas.buscarPorId(principalId);
    expect(persistida?.estadoPublicacion).toBe('PUBLICADA');
    expect(
      persistida?.semanas.map(({ numero, rir }) => [numero, rir?.valor]),
    ).toEqual([
      [1, 3],
      [2, 2],
      [3, 0],
    ]);
    const fuerza = persistida?.todosLosDias.find(
      ({ id }) => id === dias.fuerza,
    );
    const sentadilla = fuerza?.todosLosEjercicios.find(
      ({ id }) => id === ejercicios.sentadillaFuerza,
    );
    expect(sentadilla?.seriesDeSemana(2)).toEqual(series(10, 10, 10));
    expect(sentadilla?.seriesDeSemana(4)).toEqual([]);
    expect(sentadilla?.descansoSegundos?.valor).toBe(90);
    expect(sentadilla?.indicaciones?.valor).toBe('Controlar la bajada.');
    expect(
      fuerza?.todosLosEjercicios.find(
        ({ id }) => id === ejercicios.ejercicioRetirado,
      )?.eliminado,
    ).toBe(true);
    const retirado = persistida?.todosLosDias.find(
      ({ id }) => id === dias.retirado,
    );
    expect(retirado?.eliminado).toBe(true);
    expect(
      retirado?.todosLosEjercicios.find(
        ({ id }) => id === ejercicios.ejercicioDelDiaRetirado,
      )?.eliminado,
    ).toBe(true);
    expect((await rutinas.buscarPorId(borradorId))?.estadoPublicacion).toBe(
      'BORRADOR',
    );
  });

  it('devuelve 401 sin token y 403 con una cuenta de entrenador', async () => {
    await http.get(RUTA).expect(401, { error: 'Tenés que iniciar sesión.' });
    await consultar('entrenadorA').expect(403, {
      error: 'No tenés permiso para realizar esta acción.',
    });
  });

  it('sólo consulta al alumno autenticado aunque se envíe alumno_id ajeno', async () => {
    fijarFecha('2026-05-11');
    const propia = await consultar().expect(200);
    expect(propia.body).toMatchObject({ rutina: { id: fixtures.principalId } });
    const cuerpo: unknown = propia.body;
    const conParametro = await consultar('alumnoA', {
      alumno_id: fixtures.alumnoBId,
    }).expect(200);
    expect(conParametro.body).toEqual(cuerpo);
    await consultar('alumnoB').expect(200, { rutina: null });
    await consultar('alumnoB', { alumno_id: fixtures.alumnoAId }).expect(200, {
      rutina: null,
    });
  });

  it('resuelve la consulta con el reloj real de la aplicación', async () => {
    expect(reloj).toBeInstanceOf(RelojSistema);
    const antes = reloj.hoy();
    const respuesta = await consultar().expect(200);
    const despues = reloj.hoy();
    const idVigente = (fecha: string) => {
      if (fecha >= '2026-05-04' && fecha <= '2026-05-31')
        return fixtures.principalId;
      if (fecha >= '2026-06-03' && fecha <= '2026-06-16')
        return fixtures.siguienteId;
      return null;
    };
    // La fecha puede avanzar si la solicitud cruza la medianoche en Córdoba.
    const cuerpo: unknown = respuesta.body;
    if (
      typeof cuerpo !== 'object' ||
      cuerpo === null ||
      !('rutina' in cuerpo)
    ) {
      throw new Error('La respuesta no incluye rutina.');
    }
    const { rutina } = cuerpo;
    const id =
      typeof rutina === 'object' && rutina !== null && 'id' in rutina
        ? rutina.id
        : rutina;
    expect([antes, despues].map(idVigente)).toContain(id);
  });
});
