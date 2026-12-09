import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RegistroEntrenamiento } from '../src/modules/registro/domain/registro-entrenamiento';
import {
  ConflictoVersionRegistroEntrenamiento,
  RegistroEntrenamientoRepository,
} from '../src/modules/registro/domain/registro-entrenamiento.repository';
import { RegistroLecturaService } from '../src/modules/registro/infrastructure/services/registro-lectura.service';
import { RegistroModule } from '../src/modules/registro/registro.module';

const FECHA = '2024-02-29';
const DIA_ID = 9;
const PLAN = {
  semana: 2,
  rir: null,
  series: [{ numero: 1, repeticiones: 10 }],
};
const EJERCICIOS_ACTIVOS = new Map([
  [12, 112],
  [13, 113],
  [15, 115],
]);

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
  const esquema = `registro_${randomUUID().replaceAll('-', '')}`;
  const registros = `"${esquema}".registro_entrenamiento`;
  const ejercicios = `"${esquema}".registro_ejercicio`;
  const series = `"${esquema}".serie_realizada`;
  let conexion: DataSource | undefined;
  let esquemaCreado = false;
  let modulo: TestingModule | undefined;
  let repositorio: RegistroEntrenamientoRepository;
  let alumnoId = 100;

  beforeAll(async () => {
    const opciones = opcionesConexion();
    const independiente = new DataSource(opciones);
    conexion = independiente;
    await independiente.initialize();
    const [{ server_version_num: version }] = await independiente.query<
      { server_version_num: string }[]
    >('SHOW server_version_num');
    if (Math.trunc(Number(version) / 10000) !== 16) {
      throw new Error('Las pruebas de Registro requieren PostgreSQL 16.');
    }
    await independiente.query(`CREATE SCHEMA "${esquema}"`);
    esquemaCreado = true;
    modulo = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...opciones,
          schema: esquema,
          autoLoadEntities: true,
          synchronize: true,
          retryAttempts: 1,
        }),
        RegistroModule,
      ],
    }).compile();
    repositorio = modulo.get(RegistroEntrenamientoRepository);
  }, 30000);

  afterAll(async () => {
    try {
      await modulo?.close();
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

  beforeEach(() => {
    alumnoId += 1;
  });

  function nuevoRegistro(fecha = FECHA): RegistroEntrenamiento {
    const registro = RegistroEntrenamiento.crear(
      {
        alumnoId,
        diaId: DIA_ID,
        fecha,
        observacionGeneral: 'Entrenamiento de prueba',
        ejercicios: [12, 13, 14, 16].map((id) => ({
          ejercicioRutinaId: id,
          ejercicioBancoId: id + 100,
          plan: PLAN,
        })),
      },
      FECHA,
    );
    registro.aplicarCarga(
      new Map([
        [
          12,
          [
            { numero: 1, peso: 72.35, repeticiones: 10 },
            { numero: 3, peso: 0 },
            { numero: 4 },
          ],
        ],
        [13, [{ numero: 1, repeticiones: 8 }]],
        [14, [{ numero: 1, peso: 20 }]],
      ]),
      new Map([...EJERCICIOS_ACTIVOS, [14, 114]]),
    );
    return registro;
  }

  async function buscar() {
    const encontrado = await repositorio.buscarPorAlumnoDiaYFecha(
      alumnoId,
      DIA_ID,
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
      `SELECT r.id, r.version, r.observacion_general, e.id AS ejercicio_id,
              e.ejercicio_rutina_id, e.plan, e.observacion, s.id AS serie_id,
              s.numero, s.peso::text AS peso, s.repeticiones
         FROM ${registros} r
         LEFT JOIN ${ejercicios} e ON e.registro_entrenamiento_id = r.id
         LEFT JOIN ${series} s ON s.registro_ejercicio_id = e.id
        WHERE r.alumno_id = $1 ORDER BY r.id, e.id, s.numero`,
      [alumnoId],
    );
  }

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
        ejercicio_rutina_id: 12,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 13,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 14,
        observacion: null,
        plan: PLAN,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 16,
        observacion: null,
        plan: PLAN,
      }),
    ]);
    expect(await filasSeries(id)).toEqual([
      expect.objectContaining({
        ejercicio_rutina_id: 12,
        numero: 1,
        peso: '72.35',
        repeticiones: 10,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 12,
        numero: 3,
        peso: '0',
        repeticiones: null,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 13,
        numero: 1,
        peso: null,
        repeticiones: 8,
      }),
      expect.objectContaining({
        ejercicio_rutina_id: 14,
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
        WHERE registro_entrenamiento_id = $2 AND ejercicio_rutina_id = 14`,
      ['Observación histórica', creado.registro.id],
    );
    const { registro, version } = await buscar();
    expect(
      registro.ejercicios.find(
        ({ ejercicioRutinaId }) => ejercicioRutinaId === 14,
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
          12,
          [
            { numero: 1, peso: 80.25 },
            { numero: 5, repeticiones: 6 },
          ],
        ],
        [13, []],
        [14, [{ numero: 1, peso: 99 }]],
        [15, [{ numero: 2, peso: 0 }]],
      ]),
      EJERCICIOS_ACTIVOS,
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
        ejercicio_rutina_id: 15,
        observacion: null,
        plan: null,
        plan_sql_null: true,
      }),
    ]);
    expect(await filasSeries(registro.id)).toEqual([
      { ...seriesPrevias[0], peso: '80.25', repeticiones: null },
      expect.objectContaining({
        ejercicio_rutina_id: 12,
        numero: 5,
        peso: null,
        repeticiones: 6,
      }),
      seriesPrevias[3],
      expect.objectContaining({
        ejercicio_rutina_id: 15,
        numero: 2,
        peso: '0',
        repeticiones: null,
      }),
    ]);
    expect(await filasEjercicios(otro.registro.id)).toEqual(otrosEjercicios);
    expect(await filasSeries(otro.registro.id)).toEqual(otrasSeries);
    expect(
      await repositorio.buscarPorAlumnoDiaYFecha(
        alumnoId,
        DIA_ID,
        '2024-02-28',
      ),
    ).toEqual(otro);
  });

  it('rechaza la clave duplicada de alumno, día de entrenamiento y fecha', async () => {
    await repositorio.guardar(nuevoRegistro());
    await expect(repositorio.guardar(nuevoRegistro())).rejects.toMatchObject({
      code: '23505',
    });
  });

  it('rechaza un ejercicio de rutina duplicado dentro del registro', async () => {
    const { registro } = await repositorio.guardar(nuevoRegistro());
    await expect(
      conexion!.query(
        `INSERT INTO ${ejercicios} (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id)
       VALUES ($1, 12, 112)`,
        [registro.id],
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
      new Map([[13, [{ numero: 1, repeticiones: 2147483648 }]]]),
      EJERCICIOS_ACTIVOS,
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
        [12, [{ numero: 1, peso: 90 }]],
        [13, [{ numero: 1, repeticiones: 2147483648 }]],
      ]),
      EJERCICIOS_ACTIVOS,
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
          new Map([[12, [{ numero: 1, peso: pesos[indice] }]]]),
          EJERCICIOS_ACTIVOS,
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

  describe('RegistroLecturaService', () => {
    let lectura: RegistroLecturaService;
    let id: number;
    let idAnterior: number;
    let idMismaFecha: number;
    const fechaAnterior = '2024-02-28';
    const otroAlumnoId = 1000;

    beforeEach(async () => {
      lectura = modulo!.get(RegistroLecturaService);
      ({ id } = (await repositorio.guardar(nuevoRegistro())).registro);
      ({ id: idAnterior } = (
        await repositorio.guardar(nuevoRegistro(fechaAnterior))
      ).registro);
      [{ id: idMismaFecha }] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${registros} (alumno_id, dia_id, fecha)
         VALUES ($1, $2, $3) RETURNING id`,
        [alumnoId, DIA_ID + 1, FECHA],
      );
      const [{ id: idOtroAlumno }] = await conexion!.query<{ id: number }[]>(
        `INSERT INTO ${registros} (alumno_id, dia_id, fecha)
         VALUES ($1, $2, $3) RETURNING id`,
        [otroAlumnoId, alumnoId, FECHA],
      );
      await conexion!.query(
        `INSERT INTO ${ejercicios}
           (registro_entrenamiento_id, ejercicio_rutina_id, ejercicio_banco_id)
         VALUES ($1, 12, 112), ($2, 12, 112), ($2, 99, 199)`,
        [idMismaFecha, idOtroAlumno],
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
         VALUES ($1, 11, 111)`,
        [id],
      );
    });

    it('lista el historial del alumno por fecha e id descendentes', async () => {
      expect(await lectura.listarPorAlumno(alumnoId)).toStrictEqual([
        { id: idMismaFecha, fecha: FECHA, diaId: DIA_ID + 1 },
        { id, fecha: FECHA, diaId: DIA_ID },
        { id: idAnterior, fecha: fechaAnterior, diaId: DIA_ID },
      ]);
      expect(await lectura.listarPorAlumno(0)).toEqual([]);
    });

    it('recupera el detalle histórico con planes, series y opcionales', async () => {
      await conexion!.query(
        `INSERT INTO ${series} (registro_ejercicio_id, numero, repeticiones)
         SELECT id, 2, 8 FROM ${ejercicios}
         WHERE registro_entrenamiento_id = $1 AND ejercicio_rutina_id = 12`,
        [id],
      );
      const ejercicio = (
        ejercicioRutinaId: number,
        seriesRealizadas: unknown[],
        plan: typeof PLAN | null = PLAN,
      ) => ({
        ejercicioRutinaId,
        ejercicioBancoId: ejercicioRutinaId + 100,
        observacion: null,
        plan,
        series: seriesRealizadas,
      });

      expect(await lectura.obtenerDetalle(id)).toStrictEqual({
        id,
        alumnoId,
        diaId: DIA_ID,
        fecha: FECHA,
        observacionGeneral: 'Entrenamiento de prueba',
        ejercicios: [
          ejercicio(12, [
            { numero: 1, peso: 72.35, repeticiones: 10 },
            { numero: 2, peso: null, repeticiones: 8 },
            { numero: 3, peso: 0, repeticiones: null },
          ]),
          ejercicio(13, [{ numero: 1, peso: null, repeticiones: 8 }]),
          ejercicio(14, [{ numero: 1, peso: 20, repeticiones: null }]),
          ejercicio(16, []),
          ejercicio(11, [], null),
        ],
      });
      expect(await lectura.obtenerDetalle(0)).toBeNull();
    });

    it('lista ids únicos con peso y conserva los ejercicios históricos', async () => {
      expect((await lectura.listarEjercicioIdsConPeso(alumnoId)).sort()).toEqual([
        112, 114,
      ]);
      expect(await lectura.listarEjercicioIdsConPeso(0)).toEqual([]);
    });

    it('lista todos los pesos del ejercicio por fecha, incluso los repetidos y el cero', async () => {
      const pesos = await lectura.listarPesosPorEjercicio(alumnoId, 112);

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
      expect(await lectura.listarPesosPorEjercicio(alumnoId, 113)).toEqual([]);
      expect(await lectura.listarPesosPorEjercicio(0, 112)).toEqual([]);
    });
  });
});
