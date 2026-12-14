import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { RegistroInicial1796928852666 } from '../src/migrations/1796928852666-RegistroInicial';
import { EjercicioBanco } from '../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import { Reloj, RelojFijo } from '../src/modules/common/domain/reloj';
import { configurarApp } from '../src/modules/common/http/configurar-app';
import { Alumno } from '../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../src/modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../src/modules/identidad/infrastructure/security/token.service';
import { DiaEntrenamiento } from '../src/modules/planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../src/modules/planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../src/modules/planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../src/modules/planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../src/modules/planificacion/infrastructure/entities/serie-planificada.entity';
import { UltimaCargaPort } from '../src/modules/registro/application/ultima-carga.port';
import { RegistroEntrenamiento } from '../src/modules/registro/domain/registro-entrenamiento';
import {
  ConflictoVersionRegistroEntrenamiento,
  RegistroEntrenamientoRepository,
} from '../src/modules/registro/domain/registro-entrenamiento.repository';
import { RegistroLecturaService } from '../src/modules/registro/infrastructure/services/registro-lectura.service';
import { RegistroModule } from '../src/modules/registro/registro.module';
import { SeguimientoModule } from '../src/modules/seguimiento/seguimiento.module';

const FECHA = '2024-02-29';
const ENTIDADES_EXTERNAS = [
  Alumno,
  Cuenta,
  Entrenador,
  Rutina,
  DiaEntrenamiento,
  EjercicioRutina,
  SemanaRutina,
  SeriePlanificada,
  EjercicioBanco,
];
const TABLAS_EXTERNAS = [
  'alumno',
  'cuenta',
  'dia_entrenamiento',
  'ejercicio_banco',
  'ejercicio_rutina',
  'entrenador',
  'rutina',
  'semana_rutina',
  'serie_planificada',
];
const TABLAS_REGISTRO = [
  'registro_ejercicio',
  'registro_entrenamiento',
  'serie_realizada',
];
const PLAN = {
  semana: 2,
  rir: null,
  series: [{ numero: 1, repeticiones: 10 }],
};
const FK_EXTERNAS = [
  { origen: 'registro_entrenamiento', columna: 'alumno_id', destino: 'alumno' },
  {
    origen: 'registro_entrenamiento',
    columna: 'dia_id',
    destino: 'dia_entrenamiento',
  },
  {
    origen: 'registro_ejercicio',
    columna: 'ejercicio_rutina_id',
    destino: 'ejercicio_rutina',
  },
  {
    origen: 'registro_ejercicio',
    columna: 'ejercicio_banco_id',
    destino: 'ejercicio_banco',
  },
] as const;

function opcionesConexion() {
  const {
    REGISTRO_TEST_HOST: host,
    REGISTRO_TEST_PORT: port,
    REGISTRO_TEST_USER: username,
    REGISTRO_TEST_DB: database,
    REGISTRO_TEST_PASSWORD: password,
  } = process.env;
  if (
    host !== '127.0.0.1' ||
    port !== '55432' ||
    username !== 'registro_test' ||
    database !== 'registro_p07_test' ||
    !password?.trim()
  ) {
    throw new Error(
      'Configurá REGISTRO_TEST_* para la instancia aislada en 127.0.0.1:55432, con usuario registro_test, base registro_p07_test y contraseña presente.',
    );
  }
  return {
    type: 'postgres' as const,
    host,
    port: Number(port),
    username,
    database,
    password,
  };
}

const describirIntegracion =
  process.env.REGISTRO_TEST_ENABLED === 'true' ? describe : describe.skip;

describirIntegracion('RegistroEntrenamientoRepository con PostgreSQL', () => {
  const usarMigracion = process.env.REGISTRO_TEST_MIGRATION === 'true';
  const esquema = `registro_${randomUUID().replaceAll('-', '')}`;
  const registros = `"${esquema}".registro_entrenamiento`;
  const ejercicios = `"${esquema}".registro_ejercicio`;
  const series = `"${esquema}".serie_realizada`;
  let conexion: DataSource | undefined;
  let esquemaCreado = false;
  let modulo: TestingModule | undefined;
  let app: INestApplication<App> | undefined;
  let repositorio: RegistroEntrenamientoRepository;
  let fixtures: Awaited<ReturnType<typeof crearFixtures>>;
  let ejerciciosActivos: Map<number, number>;

  async function crearFixtures() {
    const fuente = modulo!.get(DataSource);
    const entrenador = await fuente.getRepository(Entrenador).save({
      nombre: 'Entrenador',
      apellido: 'De prueba',
    });
    const alumnos = fuente.getRepository(Alumno);
    const alumno = await alumnos.save({
      nombre: 'Alumno',
      apellido: 'De prueba',
      dni: String(10000000 + entrenador.id),
      entrenador,
    });
    const otroAlumno = await alumnos.save({
      nombre: 'Otro alumno',
      apellido: 'De prueba',
      dni: String(20000000 + entrenador.id),
      entrenador,
    });
    const rutinas = fuente.getRepository(Rutina);
    const rutina = await rutinas.save({
      alumnoId: alumno.id,
      nombre: 'Rutina de prueba',
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
      fechaInicio: '2024-02-22',
    });
    const otraRutina = await rutinas.save({
      alumnoId: otroAlumno.id,
      nombre: 'Otra rutina',
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
    });
    const dias = fuente.getRepository(DiaEntrenamiento);
    const dia = await dias.save({ rutina, nombre: 'Principal', orden: 1 });
    const otroDia = await dias.save({
      rutina,
      nombre: 'Alternativo',
      orden: 2,
    });
    const diaSinEjercicios = await dias.save({
      rutina,
      nombre: 'Sin ejercicios',
      orden: 3,
    });
    const diaOtroAlumno = await dias.save({
      rutina: otraRutina,
      nombre: 'Otro alumno',
      orden: 1,
    });
    const banco = fuente.getRepository(EjercicioBanco);
    const planificados = fuente.getRepository(EjercicioRutina);

    async function planificar(
      nombre: string,
      orden: number,
      eliminado = false,
    ) {
      const ejercicioBanco = await banco.save({
        nombre: `${nombre} ${alumno.id}`,
        grupoMuscular: 'Prueba',
      });
      return planificados.save({
        dia,
        orden,
        ejercicioBancoId: ejercicioBanco.id,
        eliminado,
      });
    }

    const principal = await planificar('Principal', 1);
    const sinPeso = await planificar('Sin peso', 2);
    const historico = await planificar('Histórico', 3, true);
    const agregado = await planificar('Agregado', 4);
    const sinSeries = await planificar('Sin series', 5);
    const sinPlan = await planificar('Sin plan', 6);
    const alternativo = await planificados.save({
      dia: otroDia,
      orden: 1,
      ejercicioBancoId: principal.ejercicioBancoId,
    });
    const mismoBancoOtroAlumno = await planificados.save({
      dia: diaOtroAlumno,
      orden: 1,
      ejercicioBancoId: principal.ejercicioBancoId,
    });
    const bancoExclusivoOtroAlumno = await banco.save({
      nombre: `Exclusivo ${otroAlumno.id}`,
      grupoMuscular: 'Prueba',
    });
    const exclusivoOtroAlumno = await planificados.save({
      dia: diaOtroAlumno,
      orden: 2,
      ejercicioBancoId: bancoExclusivoOtroAlumno.id,
    });
    return {
      entrenador,
      alumno,
      otroAlumno,
      dia,
      otroDia,
      diaSinEjercicios,
      diaOtroAlumno,
      principal,
      sinPeso,
      historico,
      agregado,
      sinSeries,
      sinPlan,
      alternativo,
      mismoBancoOtroAlumno,
      exclusivoOtroAlumno,
    };
  }

  async function verificarMigracion(fuente: DataSource) {
    const tablas = () =>
      fuente.query<{ nombre: string; oid: string }[]>(
        `SELECT c.relname AS nombre, c.oid::text AS oid
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = $1 AND c.relkind = 'r'
          ORDER BY c.relname`,
        [esquema],
      );
    const [{ actual }] = await fuente.query<{ actual: string | null }[]>(
      'SELECT current_schema() AS actual',
    );
    expect(actual).toBe(esquema);
    const externas = await tablas();
    expect(externas.map(({ nombre }) => nombre).sort()).toEqual(
      TABLAS_EXTERNAS,
    );

    const nombreMigracion = RegistroInicial1796928852666.name;
    const historial = () =>
      fuente.query(
        `SELECT name, timestamp::text AS timestamp FROM "${esquema}".migrations ORDER BY id`,
      );
    const registroEsperado = [
      { name: nombreMigracion, timestamp: nombreMigracion.slice(-13) },
    ];

    async function aplicarYVerificar() {
      expect((await fuente.runMigrations()).map(({ name }) => name)).toEqual([
        nombreMigracion,
      ]);
      expect(await historial()).toEqual(registroEsperado);
      expect((await tablas()).map(({ nombre }) => nombre).sort()).toEqual(
        [...TABLAS_EXTERNAS, ...TABLAS_REGISTRO, 'migrations'].sort(),
      );
      const { upQueries, downQueries } = await fuente.driver
        .createSchemaBuilder()
        .log();
      expect(upQueries).toEqual([]);
      expect(downQueries).toEqual([]);
    }

    await aplicarYVerificar();
    await fuente.undoLastMigration();
    expect(await historial()).toEqual([]);
    expect(
      (await tablas()).filter(({ nombre }) => nombre !== 'migrations'),
    ).toEqual(externas);
    await aplicarYVerificar();
  }

  beforeAll(async () => {
    const opciones = opcionesConexion();
    const independiente = new DataSource(opciones);
    conexion = independiente;
    await independiente.initialize();
    const [servidor] = await independiente.query<
      { version: number; base: string; usuario: string }[]
    >(`SELECT current_setting('server_version_num')::int AS version,
              current_database() AS base, current_user AS usuario`);
    if (
      Math.trunc(servidor.version / 10000) !== 16 ||
      servidor.base !== opciones.database ||
      servidor.usuario !== opciones.username
    ) {
      throw new Error(
        'Las pruebas requieren PostgreSQL 16 en la base aislada de Registro.',
      );
    }
    await independiente.query(`CREATE SCHEMA "${esquema}"`);
    esquemaCreado = true;
    const opcionesEsquema = {
      ...opciones,
      schema: esquema,
      extra: { options: `-c search_path="${esquema}"` },
      dropSchema: false,
      migrationsRun: false,
      installExtensions: false,
    };
    if (usarMigracion) {
      const externas = new DataSource({
        ...opcionesEsquema,
        entities: ENTIDADES_EXTERNAS,
        synchronize: false,
      });
      try {
        await externas.initialize();
        const [{ actual }] = await externas.query<{ actual: string | null }[]>(
          'SELECT current_schema() AS actual',
        );
        expect(actual).toBe(esquema);
        await externas.synchronize();
      } finally {
        if (externas.isInitialized) await externas.destroy();
      }
    }
    modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        TypeOrmModule.forRoot({
          ...opcionesEsquema,
          entities: ENTIDADES_EXTERNAS,
          migrations: usarMigracion ? [RegistroInicial1796928852666] : [],
          autoLoadEntities: true,
          synchronize: !usarMigracion,
          retryAttempts: 1,
        }),
        RegistroModule,
        SeguimientoModule,
      ],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          JWT_SECRET: randomUUID(),
          JWT_EXPIRES_IN: '1h',
        }),
      )
      .overrideProvider(Reloj)
      .useValue(new RelojFijo(FECHA))
      .compile();
    if (usarMigracion) await verificarMigracion(modulo.get(DataSource));
    repositorio = modulo.get(RegistroEntrenamientoRepository);
    app = modulo.createNestApplication<INestApplication<App>>();
    configurarApp(app);
    await app.init();
  }, 30000);

  afterAll(async () => {
    try {
      await (app ?? modulo)?.close();
    } finally {
      if (conexion?.isInitialized) {
        try {
          if (esquemaCreado) {
            await conexion.query(`DROP SCHEMA "${esquema}" CASCADE`);
          }
        } finally {
          await conexion.destroy();
        }
      }
    }
  });

  beforeEach(async () => {
    fixtures = await crearFixtures();
    ejerciciosActivos = new Map(
      [fixtures.principal, fixtures.sinPeso, fixtures.agregado].map(
        ({ id, ejercicioBancoId }) => [id, ejercicioBancoId],
      ),
    );
  });

  function nuevoRegistro(fecha = FECHA): RegistroEntrenamiento {
    const registro = RegistroEntrenamiento.crear(
      {
        alumnoId: fixtures.alumno.id,
        diaId: fixtures.dia.id,
        fecha,
        observacionGeneral: 'Entrenamiento de prueba',
        ejercicios: [
          fixtures.principal,
          fixtures.sinPeso,
          fixtures.historico,
          fixtures.sinSeries,
        ].map(({ id, ejercicioBancoId }) => ({
          ejercicioRutinaId: id,
          ejercicioBancoId,
          plan: PLAN,
        })),
      },
      FECHA,
    );
    registro.aplicarCarga(
      new Map([
        [
          fixtures.principal.id,
          [
            { numero: 1, peso: 72.35, repeticiones: 10 },
            { numero: 3, peso: 0 },
            { numero: 4 },
          ],
        ],
        [fixtures.sinPeso.id, [{ numero: 1, repeticiones: 8 }]],
        [fixtures.historico.id, [{ numero: 1, peso: 20 }]],
      ]),
      new Map([
        ...ejerciciosActivos,
        [fixtures.historico.id, fixtures.historico.ejercicioBancoId],
      ]),
    );
    return registro;
  }

  async function buscar() {
    const encontrado = await repositorio.buscarPorAlumnoDiaYFecha(
      fixtures.alumno.id,
      fixtures.dia.id,
      FECHA,
    );
    if (encontrado === null) {
      throw new Error('El registro de entrenamiento de prueba no existe.');
    }
    return encontrado;
  }

  async function filasSeries(id: number) {
    return conexion!.query(
      `SELECT s.id, s.registro_ejercicio_id, e.ejercicio_rutina_id, s.numero,
              s.peso::text AS peso, s.repeticiones
         FROM ${series} s JOIN ${ejercicios} e ON e.id = s.registro_ejercicio_id
        WHERE e.registro_entrenamiento_id = $1 ORDER BY e.id, s.numero`,
      [id],
    );
  }

  async function filasEjercicios(id: number) {
    return conexion!.query(
      `SELECT id, ejercicio_rutina_id, observacion, plan, plan IS NULL AS plan_sql_null
         FROM ${ejercicios} WHERE registro_entrenamiento_id = $1 ORDER BY id`,
      [id],
    );
  }

  async function estadoAlumno() {
    return conexion!.query(
      `SELECT r.id, r.alumno_id, r.dia_id, r.fecha::text, r.version,
              r.observacion_general, e.id AS ejercicio_id,
              e.ejercicio_rutina_id, e.ejercicio_banco_id, e.plan, e.observacion,
              s.id AS serie_id,
              s.numero, s.peso::text AS peso, s.repeticiones
         FROM ${registros} r
         LEFT JOIN ${ejercicios} e ON e.registro_entrenamiento_id = r.id
         LEFT JOIN ${series} s ON s.registro_ejercicio_id = e.id
        WHERE r.alumno_id = $1 ORDER BY r.id, e.id, s.numero`,
      [fixtures.alumno.id],
    );
  }

  describe('Integridad referencial externa', () => {
    let claves: {
      nombre: string;
      origen: string;
      columnas: string[];
      destino: string;
      columnas_destino: string[];
      esquema_destino: string;
      accion_borrado: string;
    }[];

    beforeAll(async () => {
      claves = await conexion!.query(
        `SELECT fk.conname AS nombre, origen.relname AS origen,
                ARRAY(
                  SELECT a.attname::text
                  FROM unnest(fk.conkey) WITH ORDINALITY AS k(numero, orden)
                  JOIN pg_attribute a ON a.attrelid = fk.conrelid AND a.attnum = k.numero
                  ORDER BY k.orden
                ) AS columnas, destino.relname AS destino,
                ARRAY(
                  SELECT a.attname::text
                  FROM unnest(fk.confkey) WITH ORDINALITY AS k(numero, orden)
                  JOIN pg_attribute a ON a.attrelid = fk.confrelid AND a.attnum = k.numero
                  ORDER BY k.orden
                ) AS columnas_destino,
                nd.nspname AS esquema_destino, fk.confdeltype AS accion_borrado
           FROM pg_constraint fk
           JOIN pg_class origen ON origen.oid = fk.conrelid
           JOIN pg_namespace no ON no.oid = origen.relnamespace
           JOIN pg_class destino ON destino.oid = fk.confrelid
           JOIN pg_namespace nd ON nd.oid = destino.relnamespace
          WHERE fk.contype = 'f' AND no.nspname = $1
            AND origen.relname IN ('registro_entrenamiento', 'registro_ejercicio')
            AND (nd.oid <> no.oid OR destino.relname <> 'registro_entrenamiento')`,
        [esquema],
      );
    });

    function nombreClave(origen: string, columna: string) {
      const clave = claves.find(
        (fk) => fk.origen === origen && fk.columnas.includes(columna),
      );
      if (!clave) {
        throw new Error(`No se encontró la FK de ${origen}.${columna}.`);
      }
      return clave.nombre;
    }

    it('declara las cuatro FK externas con ON DELETE RESTRICT en el catálogo', () => {
      expect(claves).toHaveLength(FK_EXTERNAS.length);
      expect(claves).toEqual(
        expect.arrayContaining(
          FK_EXTERNAS.map(({ origen, columna, destino }) =>
            expect.objectContaining({
              origen,
              columnas: [columna],
              destino,
              columnas_destino: ['id'],
              esquema_destino: esquema,
              accion_borrado: 'r',
            }),
          ),
        ),
      );
    });

    it.each(FK_EXTERNAS)(
      'rechaza $origen.$columna si falta la fila en $destino',
      async ({ origen, columna, destino }) => {
        const { registro } = await repositorio.guardar(nuevoRegistro());
        const [ejercicio] = await filasEjercicios(registro.id);
        const id =
          origen === 'registro_entrenamiento' ? registro.id : ejercicio.id;
        const [{ inexistente }] = await conexion!.query<
          { inexistente: number }[]
        >(
          `SELECT COALESCE(max(id), 0) + 1 AS inexistente FROM "${esquema}".${destino}`,
        );

        await expect(
          conexion!.query(
            `UPDATE "${esquema}".${origen} SET ${columna} = $1 WHERE id = $2`,
            [inexistente, id],
          ),
        ).rejects.toMatchObject({
          code: '23503',
          constraint: nombreClave(origen, columna),
        });
      },
    );

    it.each(FK_EXTERNAS)(
      'impide borrar físicamente $destino y conserva el historial',
      async ({ origen, columna, destino }) => {
        const creado = await repositorio.guardar(nuevoRegistro());
        // El día sin ejercicios evita que la FK de EjercicioRutina rechace el DELETE.
        if (destino === 'dia_entrenamiento') {
          await conexion!.query(
            `INSERT INTO ${registros} (alumno_id, dia_id, fecha) VALUES ($1, $2, $3)`,
            [fixtures.alumno.id, fixtures.diaSinEjercicios.id, FECHA],
          );
        }
        const ids = {
          alumno: fixtures.alumno.id,
          dia_entrenamiento: fixtures.diaSinEjercicios.id,
          ejercicio_rutina: fixtures.principal.id,
          ejercicio_banco: fixtures.principal.ejercicioBancoId,
        };
        const anterior = await estadoAlumno();

        await expect(
          conexion!.query(`DELETE FROM "${esquema}".${destino} WHERE id = $1`, [
            ids[destino],
          ]),
        ).rejects.toMatchObject({
          code: '23503',
          constraint: nombreClave(origen, columna),
        });
        expect(await estadoAlumno()).toEqual(anterior);
        expect(await buscar()).toEqual(creado);
      },
    );

    it('conserva el historial consultable tras dar de baja lógicamente el día y un ejercicio', async () => {
      const creado = await repositorio.guardar(nuevoRegistro());
      const id = creado.registro.id!;
      const lectura = modulo!.get(RegistroLecturaService);
      const detalle = await lectura.obtenerDetalle(id);
      const pesos = await lectura.listarPesosPorEjercicio(
        fixtures.alumno.id,
        fixtures.principal.ejercicioBancoId,
      );
      const fuente = modulo!.get(DataSource);
      const dias = fuente.getRepository(DiaEntrenamiento);
      const planificados = fuente.getRepository(EjercicioRutina);
      await dias.update(fixtures.dia.id, { eliminado: true });
      await planificados.update(fixtures.principal.id, { eliminado: true });

      expect(await dias.findOneByOrFail({ id: fixtures.dia.id })).toMatchObject(
        {
          eliminado: true,
        },
      );
      expect(
        await planificados.findOneByOrFail({ id: fixtures.principal.id }),
      ).toMatchObject({ eliminado: true });
      expect(await buscar()).toEqual(creado);
      expect(await lectura.listarPorAlumno(fixtures.alumno.id)).toEqual([
        { id, fecha: FECHA, diaId: fixtures.dia.id },
      ]);
      expect(detalle).not.toBeNull();
      expect(await lectura.obtenerDetalle(id)).toEqual(detalle);
      expect(pesos.map(({ peso }) => peso).sort((a, b) => a - b)).toEqual([
        0, 72.35,
      ]);
      const pesosTrasLaBaja = await lectura.listarPesosPorEjercicio(
        fixtures.alumno.id,
        fixtures.principal.ejercicioBancoId,
      );
      expect(pesosTrasLaBaja).toHaveLength(pesos.length);
      expect(pesosTrasLaBaja).toEqual(expect.arrayContaining(pesos));
    });
  });

  it('crea y recupera el agregado y conserva los valores SQL', async () => {
    const creado = await repositorio.guardar(nuevoRegistro());
    const id = creado.registro.id;
    expect(id).toBeGreaterThan(0);
    expect(creado.version).toBe(1);
    expect(await buscar()).toEqual(creado);
    expect(creado.registro.fecha.valor).toBe(FECHA);
    expect(
      creado.registro.ejercicios[0].series.map(
        ({ peso }) => peso?.valor ?? null,
      ),
    ).toEqual([72.35, 0]);
    expect(
      await conexion!.query(
        `SELECT fecha::text, observacion_general, version FROM ${registros} WHERE id = $1`,
        [id],
      ),
    ).toEqual([
      {
        fecha: FECHA,
        observacion_general: 'Entrenamiento de prueba',
        version: 1,
      },
    ]);
    expect(await filasEjercicios(id)).toEqual([
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.principal.id,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.sinPeso.id,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.historico.id,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.sinSeries.id,
        observacion: null,
        plan: PLAN,
      }),
    ]);
    expect(await filasSeries(id)).toEqual([
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.principal.id,
        numero: 1,
        peso: '72.35',
        repeticiones: 10,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.principal.id,
        numero: 3,
        peso: '0',
        repeticiones: null,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.sinPeso.id,
        numero: 1,
        peso: null,
        repeticiones: 8,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.historico.id,
        numero: 1,
        peso: '20',
        repeticiones: null,
      }),
    ]);
  });

  it('corrige series conservando IDs, planes, historial y otros registros', async () => {
    const creado = await repositorio.guardar(nuevoRegistro());
    await conexion!.query(
      `UPDATE ${ejercicios} SET observacion = $1
        WHERE registro_entrenamiento_id = $2 AND ejercicio_rutina_id = $3`,
      ['Observación histórica', creado.registro.id, fixtures.historico.id],
    );
    const { registro, version } = await buscar();
    expect(
      registro.ejercicios.find(
        ({ ejercicioRutinaId }) => ejercicioRutinaId === fixtures.historico.id,
      )?.observacion,
    ).toBe('Observación histórica');
    const otro = await repositorio.guardar(nuevoRegistro('2024-02-28'));
    const otrosEjercicios = await filasEjercicios(otro.registro.id);
    const otrasSeries = await filasSeries(otro.registro.id);
    const previos = await filasEjercicios(registro.id);
    const seriesPrevias = await filasSeries(registro.id);
    registro.aplicarCarga(
      new Map([
        [
          fixtures.principal.id,
          [
            { numero: 1, peso: 80.25 },
            { numero: 5, repeticiones: 6 },
          ],
        ],
        [fixtures.sinPeso.id, []],
        [fixtures.historico.id, [{ numero: 1, peso: 99 }]],
        [fixtures.agregado.id, [{ numero: 2, peso: 0 }]],
      ]),
      ejerciciosActivos,
    );

    const corregido = await repositorio.guardar(registro, version);

    expect(corregido.version).toBe(2);
    expect(corregido.registro.id).toBe(registro.id);
    expect((await buscar()).registro.ejercicios).toEqual(
      corregido.registro.ejercicios,
    );
    expect(await filasEjercicios(registro.id)).toEqual([
      ...previos,
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.agregado.id,
        observacion: null,
        plan: null,
        plan_sql_null: true,
      }),
    ]);
    expect(await filasSeries(registro.id)).toEqual([
      { ...seriesPrevias[0], peso: '80.25', repeticiones: null },
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.principal.id,
        numero: 5,
        peso: null,
        repeticiones: 6,
      }),
      seriesPrevias[3],
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.agregado.id,
        numero: 2,
        peso: '0',
        repeticiones: null,
      }),
    ]);
    expect(await filasEjercicios(otro.registro.id)).toEqual(otrosEjercicios);
    expect(await filasSeries(otro.registro.id)).toEqual(otrasSeries);
    expect(
      await repositorio.buscarPorAlumnoDiaYFecha(
        fixtures.alumno.id,
        fixtures.dia.id,
        '2024-02-28',
      ),
    ).toEqual(otro);
  });

  it('rechaza la clave duplicada de alumno, día de entrenamiento y fecha', async () => {
    await repositorio.guardar(nuevoRegistro());
    await expect(repositorio.guardar(nuevoRegistro())).rejects.toMatchObject({
      name: 'RegistroYaCreadoError',
      cause: { code: '23505', constraint: 'UQ_4e32fa462d1c1d3eb464a710796' },
    });
  });

  it('rechaza un ejercicio de rutina duplicado dentro del registro', async () => {
    const { registro } = await repositorio.guardar(nuevoRegistro());
    await expect(
      conexion!.query(
        `INSERT INTO ${ejercicios} (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id)
       VALUES ($1, $2, $3)`,
        [
          registro.id,
          fixtures.principal.id,
          fixtures.principal.ejercicioBancoId,
        ],
      ),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('rechaza un número de serie duplicado dentro del ejercicio registrado', async () => {
    const { registro } = await repositorio.guardar(nuevoRegistro());
    const [ejercicio] = await filasEjercicios(registro.id);
    await expect(
      conexion!.query(
        `INSERT INTO ${series} (registro_ejercicio_id, numero, peso) VALUES ($1, 1, 15)`,
        [ejercicio.id],
      ),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('revierte el alta completa si PostgreSQL rechaza la escritura de una serie', async () => {
    const registro = nuevoRegistro();
    registro.aplicarCarga(
      new Map([
        [fixtures.sinPeso.id, [{ numero: 1, repeticiones: 2147483648 }]],
      ]),
      ejerciciosActivos,
    );
    const conteos = () =>
      conexion!.query(
        `SELECT (SELECT count(*) FROM ${registros}) AS registros,
              (SELECT count(*) FROM ${ejercicios}) AS ejercicios,
              (SELECT count(*) FROM ${series}) AS series`,
      );
    const anteriores = await conteos();

    await expect(repositorio.guardar(registro)).rejects.toMatchObject({
      code: '22003',
    });
    expect(await conteos()).toEqual(anteriores);
    expect(await estadoAlumno()).toEqual([]);
  });

  it('revierte el incremento de versión y los cambios previos si falla una serie', async () => {
    const original = await repositorio.guardar(nuevoRegistro());
    const { registro, version } = await buscar();
    const anterior = await estadoAlumno();
    registro.aplicarCarga(
      new Map([
        [fixtures.principal.id, [{ numero: 1, peso: 90 }]],
        [fixtures.sinPeso.id, [{ numero: 1, repeticiones: 2147483648 }]],
      ]),
      ejerciciosActivos,
    );

    await expect(repositorio.guardar(registro, version)).rejects.toMatchObject({
      code: '22003',
    });
    expect(await estadoAlumno()).toEqual(anterior);
    expect(await buscar()).toEqual(original);
  });

  it('confirma una sola corrección concurrente de la misma versión', async () => {
    await repositorio.guardar(nuevoRegistro());
    const lecturas = await Promise.all([buscar(), buscar()]);
    expect(lecturas[0].registro).not.toBe(lecturas[1].registro);
    expect(lecturas.map(({ version }) => version)).toEqual([1, 1]);
    const pesos = [40.25, 50.75];
    const resultados = await Promise.allSettled(
      lecturas.map(({ registro, version }, indice) => {
        registro.aplicarCarga(
          new Map([
            [fixtures.principal.id, [{ numero: 1, peso: pesos[indice] }]],
          ]),
          ejerciciosActivos,
        );
        return repositorio.guardar(registro, version);
      }),
    );
    const ganadores = resultados.filter(
      (resultado) => resultado.status === 'fulfilled',
    );
    const conflictos = resultados.filter(
      (resultado) => resultado.status === 'rejected',
    );

    expect(ganadores).toHaveLength(1);
    expect(conflictos).toHaveLength(1);
    expect(conflictos[0].reason).toBeInstanceOf(
      ConflictoVersionRegistroEntrenamiento,
    );
    const persistido = await buscar();
    expect(persistido).toEqual(ganadores[0].value);
    expect(persistido.version).toBe(2);
    expect(
      persistido.registro.ejercicios[0].series.map(({ peso }) => peso?.valor),
    ).toEqual([pesos[resultados.indexOf(ganadores[0])]]);
  });

  it('conserva los recuentos y las identidades al repetir el guardado con la versión vigente', async () => {
    const inicial = await repositorio.guardar(nuevoRegistro());
    const estadoSinVersion = async () =>
      (await estadoAlumno()).map(({ version, ...fila }) => fila);
    const anterior = await estadoSinVersion();

    const segundo = await repositorio.guardar(
      inicial.registro,
      inicial.version,
    );
    const tercero = await repositorio.guardar(
      segundo.registro,
      segundo.version,
    );

    expect(tercero.version).toBe(3);
    expect(await estadoSinVersion()).toEqual(anterior);
    expect(await buscar()).toEqual(tercero);
  });

  it('elige una sola última carga histórica por fecha, registro y ejercicio', async () => {
    const fuente = modulo!.get(DataSource);
    const bancoId = fixtures.principal.ejercicioBancoId;
    const rutinaAnterior = await fuente.getRepository(Rutina).save({
      alumnoId: fixtures.alumno.id,
      nombre: 'Rutina anterior',
      duracionSemanas: 1,
      estadoPublicacion: 'PUBLICADA',
      fechaInicio: '2024-02-01',
    });
    const diaAnterior = await fuente.getRepository(DiaEntrenamiento).save({
      rutina: rutinaAnterior,
      nombre: 'Día histórico',
      orden: 1,
      eliminado: true,
    });
    const planificados = fuente.getRepository(EjercicioRutina);
    const ejerciciosAnteriores = await planificados.save(
      [1, 2].map((orden) => ({
        dia: diaAnterior,
        orden,
        ejercicioBancoId: bancoId,
        eliminado: true,
      })),
    );

    async function cabecera(alumnoId: number, diaId: number, fecha: string) {
      const [fila] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${registros} (alumno_id, dia_id, fecha, observacion_general)
         VALUES ($1, $2, $3, 'Observación') RETURNING id`,
        [alumnoId, diaId, fecha],
      );
      return fila.id;
    }

    async function cargar(
      registroId: number,
      ejercicio: EjercicioRutina,
      datos: readonly (readonly [number, number | null, number | null])[],
    ) {
      const [fila] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${ejercicios} (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id, plan)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [registroId, ejercicio.id, ejercicio.ejercicioBancoId, PLAN],
      );
      for (const [numero, peso, repeticiones] of datos) {
        await conexion!.query(
          `INSERT INTO ${series} (registro_ejercicio_id, numero, peso, repeticiones) VALUES ($1, $2, $3, $4)`,
          [fila.id, numero, peso, repeticiones],
        );
      }
    }

    const alumnoId = fixtures.alumno.id;
    const empatado = await cabecera(
      alumnoId,
      fixtures.otroDia.id,
      '2024-02-26',
    );
    const elegido = await cabecera(alumnoId, diaAnterior.id, '2024-02-26');
    await cargar(elegido, ejerciciosAnteriores[0], [[1, 99, 9]]);
    await cargar(elegido, ejerciciosAnteriores[1], [
      [7, null, 8],
      [2, 0, null],
      [5, 72.35, 10],
      [6, null, null],
    ]);
    await cargar(empatado, fixtures.alternativo, [[3, 98, null]]);
    await cargar(
      await cabecera(alumnoId, fixtures.dia.id, '2024-02-25'),
      fixtures.principal,
      [[4, 97, null]],
    );
    const reciente = await cabecera(alumnoId, fixtures.dia.id, '2024-02-28');
    await cargar(reciente, fixtures.principal, [[1, null, null]]);
    await cargar(reciente, fixtures.sinPeso, [[1, 96, null]]);
    await cargar(
      await cabecera(alumnoId, fixtures.dia.id, FECHA),
      fixtures.principal,
      [[1, 95, null]],
    );
    await cargar(
      await cabecera(alumnoId, fixtures.dia.id, '2024-03-01'),
      fixtures.principal,
      [[1, 94, null]],
    );
    await cargar(
      await cabecera(
        fixtures.otroAlumno.id,
        fixtures.diaOtroAlumno.id,
        '2024-02-28',
      ),
      fixtures.mismoBancoOtroAlumno,
      [[1, 93, null]],
    );

    const ultimaCarga = modulo!.get(UltimaCargaPort);
    await expect(
      ultimaCarga.buscarAnterior(alumnoId, bancoId, FECHA),
    ).resolves.toEqual({
      fecha: '2024-02-26',
      series: [
        { numero: 2, peso: 0, repeticiones: null },
        { numero: 5, peso: 72.35, repeticiones: 10 },
        { numero: 7, peso: null, repeticiones: 8 },
      ],
    });
    await expect(
      ultimaCarga.buscarAnterior(
        alumnoId,
        fixtures.exclusivoOtroAlumno.ejercicioBancoId,
        FECHA,
      ),
    ).resolves.toBeNull();
  });

  it('confirma una sola alta concurrente y conserva íntegramente la carga ganadora', async () => {
    const pesos = [32, 45];
    const resultados = await Promise.allSettled(
      pesos.map((peso) => {
        const registro = nuevoRegistro();
        registro.aplicarCarga(
          new Map([[fixtures.principal.id, [{ numero: 1, peso }]]]),
          ejerciciosActivos,
        );
        return repositorio.guardar(registro);
      }),
    );
    const ganador = resultados.find(
      (resultado) => resultado.status === 'fulfilled',
    );
    const conflicto = resultados.find(
      (resultado) => resultado.status === 'rejected',
    );
    expect(ganador).toBeDefined();
    expect(conflicto?.reason).toMatchObject({
      name: 'RegistroYaCreadoError',
      cause: { code: '23505', constraint: 'UQ_4e32fa462d1c1d3eb464a710796' },
    });
    const persistido = await buscar();
    expect(persistido).toEqual(ganador?.value);
    expect(persistido.version).toBe(1);
    expect(persistido.registro.ejercicios[0].series[0].peso?.valor).toBe(
      pesos[resultados.indexOf(ganador!)],
    );
    expect(new Set((await estadoAlumno()).map(({ id }) => id)).size).toBe(1);
  });

  it('sirve apertura, PUT y las rutas de Seguimiento con plan histórico y observaciones', async () => {
    const fuente = modulo!.get(DataSource);
    const planificados = fuente.getRepository(EjercicioRutina);
    await planificados.update(fixtures.historico.id, { eliminado: false });
    await planificados.update(fixtures.agregado.id, { eliminado: true });
    const planOriginal = await fuente.getRepository(SeriePlanificada).save({
      ejercicio: fixtures.principal,
      semana: 2,
      numero: 1,
      repeticiones: 10,
    });
    await fuente.getRepository(SemanaRutina).save({
      rutina: fixtures.dia.rutina,
      numero: 2,
      rir: 1,
    });
    const planEsperado = {
      semana: 2,
      rir: 1,
      series: [{ numero: 1, repeticiones: 10 }],
    };

    const token = modulo!
      .get(TokenService)
      .firmar({ sub: 1, rol: 'ALUMNO', usuario_id: fixtures.alumno.id });
    const http = request(app!.getHttpServer());
    const rutaAbrir = `/api/registros/abrir?dia_id=${fixtures.dia.id}&fecha=${FECHA}&alumno_id=${fixtures.otroAlumno.id}`;
    const put = (body: object) =>
      http.put('/api/registros').auth(token, { type: 'bearer' }).send(body);
    const abrir = () => http.get(rutaAbrir).auth(token, { type: 'bearer' });

    const apertura = await abrir().expect(200);
    expect(apertura.body).toMatchObject({
      registro_id: null,
      observacion_general: null,
      fecha: FECHA,
      ejercicios: expect.arrayContaining([
        expect.objectContaining({
          ejercicio_rutina_id: fixtures.principal.id,
          plan: planEsperado,
          ultima_carga: null,
          series: [],
        }),
      ]),
    });
    await expect(buscar()).rejects.toThrow('no existe');

    const cuerpo = {
      dia_id: fixtures.dia.id,
      fecha: FECHA,
      alumno_id: fixtures.otroAlumno.id,
      observacion_general: 'General',
      ejercicios: [
        {
          ejercicio_rutina_id: fixtures.principal.id,
          observacion: 'Particular',
          series: [
            { numero: 1, peso: 0 },
            { numero: 2, repeticiones: 7 },
          ],
        },
        {
          ejercicio_rutina_id: fixtures.historico.id,
          observacion: 'Histórica',
          series: [{ numero: 1, peso: 42 }],
        },
      ],
    };
    const creado = await put(cuerpo).expect(201);
    const { registro } = await buscar();
    expect(creado.body).toEqual({
      registro_id: registro.id,
      creado: true,
      ejercicios_omitidos: [],
    });
    expect(registro.observacionGeneral).toBe('General');
    expect(registro.ejercicios[0].observacion).toBe('Particular');
    await put(cuerpo).expect(200, {
      registro_id: registro.id,
      creado: false,
      ejercicios_omitidos: [],
    });
    expect(new Set((await estadoAlumno()).map(({ id }) => id)).size).toBe(1);
    await expect(
      repositorio.buscarPorAlumnoDiaYFecha(
        fixtures.otroAlumno.id,
        fixtures.dia.id,
        FECHA,
      ),
    ).resolves.toBeNull();

    await fuente
      .getRepository(SeriePlanificada)
      .update(planOriginal.id, { repeticiones: 15 });
    await planificados.update(fixtures.historico.id, { eliminado: true });
    await planificados.update(fixtures.agregado.id, { eliminado: false });
    await put({
      ...cuerpo,
      observacion_general: null,
      ejercicios: [
        {
          ejercicio_rutina_id: fixtures.principal.id,
          observacion: null,
          series: [{ numero: 3, peso: 72.35 }],
        },
        {
          ejercicio_rutina_id: fixtures.historico.id,
          observacion: null,
          series: [],
        },
        {
          ejercicio_rutina_id: fixtures.agregado.id,
          series: [{ numero: 1, repeticiones: 4 }],
        },
      ],
    }).expect(200, {
      registro_id: registro.id,
      creado: false,
      ejercicios_omitidos: [fixtures.historico.id],
    });
    const corregido = await abrir().expect(200);
    expect(corregido.body).toMatchObject({
      registro_id: registro.id,
      observacion_general: null,
      ejercicios: expect.arrayContaining([
        expect.objectContaining({
          ejercicio_rutina_id: fixtures.principal.id,
          observacion: null,
          plan: planEsperado,
          series: [{ numero: 3, peso: 72.35, repeticiones: null }],
        }),
        expect.objectContaining({
          ejercicio_rutina_id: fixtures.agregado.id,
          plan: null,
        }),
      ]),
    });
    expect(corregido.body.ejercicios).not.toContainEqual(
      expect.objectContaining({ ejercicio_rutina_id: fixtures.historico.id }),
    );

    await http
      .get('/api/registros')
      .auth(token, { type: 'bearer' })
      .expect(200, [
        {
          id: registro.id,
          fecha: FECHA,
          dia_nombre: 'Principal',
          rutina_nombre: 'Rutina de prueba',
        },
      ]);
    const detalle = await http
      .get(`/api/registros/${registro.id}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(detalle.body.ejercicios).toContainEqual(
      expect.objectContaining({
        ejercicio_rutina_id: fixtures.historico.id,
        observacion: 'Histórica',
        series: [{ numero: 1, peso: 42, repeticiones: null }],
      }),
    );
  });

  it('exige autenticación y rol de alumno y rechaza entradas inválidas por HTTP', async () => {
    const tokens = modulo!.get(TokenService);
    const alumno = tokens.firmar({
      sub: 1,
      rol: 'ALUMNO',
      usuario_id: fixtures.alumno.id,
    });
    const entrenador = tokens.firmar({
      sub: 2,
      rol: 'ENTRENADOR',
      usuario_id: fixtures.entrenador.id,
    });
    const http = request(app!.getHttpServer());
    const abrir = (fecha: string) =>
      http.get(`/api/registros/abrir?dia_id=${fixtures.dia.id}&fecha=${fecha}`);
    const guardar = () => http.put('/api/registros');
    await abrir(FECHA).expect(401);
    await guardar().expect(401);
    await abrir(FECHA).auth(entrenador, { type: 'bearer' }).expect(403);
    await guardar().auth(entrenador, { type: 'bearer' }).expect(403);
    await abrir('2024-03-01').auth(alumno, { type: 'bearer' }).expect(422, {
      error: 'No se puede registrar un entrenamiento con fecha futura.',
    });
    await abrir('2024-02-21').auth(alumno, { type: 'bearer' }).expect(422, {
      error: 'La fecha no corresponde al período de tu rutina.',
    });
    await guardar()
      .auth(alumno, { type: 'bearer' })
      .send({ dia_id: fixtures.dia.id, fecha: FECHA, ejercicios: null })
      .expect(422);
    expect(await estadoAlumno()).toEqual([]);
  });

  describe('RegistroLecturaService', () => {
    let lectura: RegistroLecturaService;
    let id: number;
    let idAnterior: number;
    let idMismaFecha: number;
    const fechaAnterior = '2024-02-28';

    beforeEach(async () => {
      lectura = modulo!.get(RegistroLecturaService);
      ({ id } = (await repositorio.guardar(nuevoRegistro())).registro);
      ({ id: idAnterior } = (
        await repositorio.guardar(nuevoRegistro(fechaAnterior))
      ).registro);
      [{ id: idMismaFecha }] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${registros} (alumno_id, dia_id, fecha)
         VALUES ($1, $2, $3) RETURNING id`,
        [fixtures.alumno.id, fixtures.otroDia.id, FECHA],
      );
      const [{ id: idOtroAlumno }] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${registros} (alumno_id, dia_id, fecha)
         VALUES ($1, $2, $3) RETURNING id`,
        [fixtures.otroAlumno.id, fixtures.diaOtroAlumno.id, FECHA],
      );
      await conexion!.query(
        `INSERT INTO ${ejercicios}
           (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id)
         VALUES ($1, $3, $4), ($2, $5, $4), ($2, $6, $7)`,
        [
          idMismaFecha,
          idOtroAlumno,
          fixtures.alternativo.id,
          fixtures.alternativo.ejercicioBancoId,
          fixtures.mismoBancoOtroAlumno.id,
          fixtures.exclusivoOtroAlumno.id,
          fixtures.exclusivoOtroAlumno.ejercicioBancoId,
        ],
      );
      await conexion!.query(
        `INSERT INTO ${series} (registro_ejercicio_id, numero, peso)
         SELECT id, 1, 99 FROM ${ejercicios}
         WHERE registro_entrenamiento_id = $1
         UNION ALL SELECT id, 1, 72.35 FROM ${ejercicios}
         WHERE registro_entrenamiento_id = $2`,
        [idOtroAlumno, idMismaFecha],
      );
      await conexion!.query(
        `INSERT INTO ${ejercicios}
           (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id)
         VALUES ($1, $2, $3)`,
        [id, fixtures.sinPlan.id, fixtures.sinPlan.ejercicioBancoId],
      );
    });

    it('lista el historial del alumno por fecha e id descendentes', async () => {
      expect(await lectura.listarPorAlumno(fixtures.alumno.id)).toStrictEqual([
        { id: idMismaFecha, fecha: FECHA, diaId: fixtures.otroDia.id },
        { id, fecha: FECHA, diaId: fixtures.dia.id },
        { id: idAnterior, fecha: fechaAnterior, diaId: fixtures.dia.id },
      ]);
      expect(await lectura.listarPorAlumno(0)).toEqual([]);
    });

    it('recupera el detalle histórico con planes, series y opcionales', async () => {
      await conexion!.query(
        `INSERT INTO ${series} (registro_ejercicio_id, numero, repeticiones)
         SELECT id, 2, 8 FROM ${ejercicios}
         WHERE registro_entrenamiento_id = $1 AND ejercicio_rutina_id = $2`,
        [id, fixtures.principal.id],
      );
      const ejercicio = (
        planificado: Pick<EjercicioRutina, 'id' | 'ejercicioBancoId'>,
        seriesRealizadas: unknown[],
        plan: typeof PLAN | null = PLAN,
      ) => ({
        ejercicioRutinaId: planificado.id,
        ejercicioBancoId: planificado.ejercicioBancoId,
        observacion: null,
        plan,
        series: seriesRealizadas,
      });

      expect(await lectura.obtenerDetalle(id)).toStrictEqual({
        id,
        alumnoId: fixtures.alumno.id,
        diaId: fixtures.dia.id,
        fecha: FECHA,
        observacionGeneral: 'Entrenamiento de prueba',
        ejercicios: [
          ejercicio(fixtures.principal, [
            { numero: 1, peso: 72.35, repeticiones: 10 },
            { numero: 2, peso: null, repeticiones: 8 },
            { numero: 3, peso: 0, repeticiones: null },
          ]),
          ejercicio(fixtures.sinPeso, [
            { numero: 1, peso: null, repeticiones: 8 },
          ]),
          ejercicio(fixtures.historico, [
            { numero: 1, peso: 20, repeticiones: null },
          ]),
          ejercicio(fixtures.sinSeries, []),
          ejercicio(fixtures.sinPlan, [], null),
        ],
      });
      expect(await lectura.obtenerDetalle(0)).toBeNull();
    });

    it('lista ids únicos con peso y conserva los ejercicios históricos', async () => {
      expect(
        (await lectura.listarEjercicioIdsConPeso(fixtures.alumno.id)).sort(
          (a, b) => a - b,
        ),
      ).toEqual([
        fixtures.principal.ejercicioBancoId,
        fixtures.historico.ejercicioBancoId,
      ]);
      expect(await lectura.listarEjercicioIdsConPeso(0)).toEqual([]);
    });

    it('lista todos los pesos del ejercicio por fecha, incluso los repetidos y el cero', async () => {
      const pesos = await lectura.listarPesosPorEjercicio(
        fixtures.alumno.id,
        fixtures.principal.ejercicioBancoId,
      );

      expect(pesos.map(({ fecha }) => fecha)).toEqual([
        fechaAnterior,
        fechaAnterior,
        FECHA,
        FECHA,
        FECHA,
      ]);
      const pesosDelDia = (fecha: string) =>
        pesos
          .filter((serie) => serie.fecha === fecha)
          .map(({ peso }) => peso)
          .sort((a, b) => a - b);
      expect(pesosDelDia(fechaAnterior)).toEqual([0, 72.35]);
      expect(pesosDelDia(FECHA)).toEqual([0, 72.35, 72.35]);
      expect(
        await lectura.listarPesosPorEjercicio(
          fixtures.alumno.id,
          fixtures.sinPeso.ejercicioBancoId,
        ),
      ).toEqual([]);
      expect(
        await lectura.listarPesosPorEjercicio(
          0,
          fixtures.principal.ejercicioBancoId,
        ),
      ).toEqual([]);
    });
  });
});
