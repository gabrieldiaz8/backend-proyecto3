import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { Rutina } from '../../src/modules/planificacion/domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../src/modules/planificacion/domain/rutina.repository';

jest.setTimeout(30000);

const HOY = '2026-12-09';
// Rutina guarda al alumno solo por id: un id alto evita chocar con datos reales.
const ALUMNO_ID = 2_000_000_000 + Math.floor(Math.random() * 100_000_000);

describe('RutinaRepository con PostgreSQL (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let repositorio: RutinaRepository;

  const borrarRutinasDelAlumno = async () => {
    await dataSource.query(
      `DELETE FROM serie_planificada WHERE ejercicio_rutina_id IN (
         SELECT e.id FROM ejercicio_rutina e
         JOIN dia_entrenamiento d ON d.id = e.dia_id
         JOIN rutina r ON r.id = d.rutina_id WHERE r.alumno_id = $1)`,
      [ALUMNO_ID],
    );
    await dataSource.query(
      `DELETE FROM semana_rutina WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = $1)`,
      [ALUMNO_ID],
    );
    await dataSource.query(
      `DELETE FROM ejercicio_rutina WHERE dia_id IN (
         SELECT d.id FROM dia_entrenamiento d
         JOIN rutina r ON r.id = d.rutina_id WHERE r.alumno_id = $1)`,
      [ALUMNO_ID],
    );
    await dataSource.query(
      `DELETE FROM dia_entrenamiento WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = $1)`,
      [ALUMNO_ID],
    );
    await dataSource.query('DELETE FROM rutina WHERE alumno_id = $1', [
      ALUMNO_ID,
    ]);
  };

  const contarFilas = async (rutinaId: number) => {
    const [fila] = await dataSource.query<
      { dias: string; ejercicios: string }[]
    >(
      `SELECT
         (SELECT count(*) FROM dia_entrenamiento WHERE rutina_id = $1) AS dias,
         (SELECT count(*) FROM ejercicio_rutina e
            JOIN dia_entrenamiento d ON d.id = e.dia_id
            WHERE d.rutina_id = $1) AS ejercicios`,
      [rutinaId],
    );
    return { dias: Number(fila.dias), ejercicios: Number(fila.ejercicios) };
  };

  // Filas de la configuración semanal: series (id, semana, número, reps) y
  // semanas (id, número, RIR), ordenadas.
  const filasSemanales = async (rutinaId: number) => {
    const series = await dataSource.query<
      { id: number; semana: number; numero: number; repeticiones: number }[]
    >(
      `SELECT s.id, s.semana, s.numero, s.repeticiones
         FROM serie_planificada s
         JOIN ejercicio_rutina e ON e.id = s.ejercicio_rutina_id
         JOIN dia_entrenamiento d ON d.id = e.dia_id
        WHERE d.rutina_id = $1
        ORDER BY e.id, s.semana, s.numero`,
      [rutinaId],
    );
    const semanas = await dataSource.query<
      { id: number; numero: number; rir: number | null }[]
    >(
      'SELECT id, numero, rir FROM semana_rutina WHERE rutina_id = $1 ORDER BY numero',
      [rutinaId],
    );
    return { series, semanas };
  };

  const diaPorNombre = (rutina: Rutina, nombre: string) => {
    const dia = rutina.todosLosDias.find((d) => d.nombre.valor === nombre);
    if (!dia || dia.id === null) {
      throw new Error(`Falta el día de entrenamiento ${nombre}`);
    }
    return dia as typeof dia & { id: number };
  };

  // Borrador con "Día A" (dos ejercicios) y "Día B" (uno), ya guardado.
  const guardarRutinaConEstructura = async (): Promise<RutinaGuardada> => {
    const borrador = Rutina.crearBorrador({
      alumnoId: ALUMNO_ID,
      nombre: 'Fuerza',
      duracionSemanas: 4,
    });
    borrador.agregarDia('Día A', HOY);
    borrador.agregarDia('Día B', HOY);
    const conDias = await repositorio.guardar(borrador);

    conDias.agregarEjercicio(
      diaPorNombre(conDias, 'Día A').id,
      { ejercicioBancoId: 10, descansoSegundos: 90, indicaciones: 'Lento' },
      HOY,
    );
    conDias.agregarEjercicio(
      diaPorNombre(conDias, 'Día A').id,
      { ejercicioBancoId: 11 },
      HOY,
    );
    conDias.agregarEjercicio(
      diaPorNombre(conDias, 'Día B').id,
      { ejercicioBancoId: 12 },
      HOY,
    );
    return repositorio.guardar(conDias);
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    repositorio = app.get(RutinaRepository);
  });

  afterEach(async () => {
    await borrarRutinasDelAlumno();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('US-06: buscarPorId trae la rutina con sus días y ejercicios en orden', async () => {
    const guardada = await guardarRutinaConEstructura();

    const encontrada = await repositorio.buscarPorId(guardada.id);

    expect(encontrada).not.toBeNull();
    expect(encontrada!.dias.map((d) => [d.nombre.valor, d.orden])).toEqual([
      ['Día A', 1],
      ['Día B', 2],
    ]);
    const [primero, segundo] = encontrada!.dias[0].ejercicios;
    expect(primero).toMatchObject({
      ejercicioBancoId: 10,
      orden: 1,
      eliminado: false,
    });
    expect(primero.descansoSegundos?.valor).toBe(90);
    expect(primero.indicaciones?.valor).toBe('Lento');
    expect(segundo).toMatchObject({
      ejercicioBancoId: 11,
      orden: 2,
      descansoSegundos: null,
      indicaciones: null,
    });
    expect(
      encontrada!.dias[1].ejercicios.map((e) => e.ejercicioBancoId),
    ).toEqual([12]);
  });

  it('US-06: guardar de nuevo actualiza las filas sin duplicarlas', async () => {
    const guardada = await guardarRutinaConEstructura();
    const idsAntes = guardada.todosLosDias.map((d) => d.id);

    const rutina = (await repositorio.buscarPorId(guardada.id))!;
    rutina.modificarDia(diaPorNombre(rutina, 'Día B').id, { orden: 1 }, HOY);
    await repositorio.guardar(rutina);

    const encontrada = (await repositorio.buscarPorId(guardada.id))!;
    expect(encontrada.dias.map((d) => d.nombre.valor)).toEqual([
      'Día B',
      'Día A',
    ]);
    expect(encontrada.todosLosDias.map((d) => d.id).sort()).toEqual(
      [...idsAntes].sort(),
    );
    expect(await contarFilas(guardada.id)).toEqual({ dias: 2, ejercicios: 3 });
  });

  it('US-06: quitar un día lo conserva marcado como eliminado, con sus ejercicios', async () => {
    const guardada = await guardarRutinaConEstructura();

    const rutina = (await repositorio.buscarPorId(guardada.id))!;
    rutina.quitarDia(diaPorNombre(rutina, 'Día A').id, HOY);
    await repositorio.guardar(rutina);

    const encontrada = (await repositorio.buscarPorId(guardada.id))!;
    expect(encontrada.dias.map((d) => [d.nombre.valor, d.orden])).toEqual([
      ['Día B', 1],
    ]);
    const quitado = diaPorNombre(encontrada, 'Día A');
    expect(quitado.eliminado).toBe(true);
    expect(quitado.todosLosEjercicios.every((e) => e.eliminado)).toBe(true);
    expect(await contarFilas(guardada.id)).toEqual({ dias: 2, ejercicios: 3 });
  });

  it('US-06: quitar un ejercicio lo conserva marcado como eliminado', async () => {
    const guardada = await guardarRutinaConEstructura();

    const rutina = (await repositorio.buscarPorId(guardada.id))!;
    const ejercicio = diaPorNombre(rutina, 'Día A').ejercicios[0];
    rutina.quitarEjercicio(ejercicio.id!, HOY);
    await repositorio.guardar(rutina);

    const diaA = diaPorNombre(
      (await repositorio.buscarPorId(guardada.id))!,
      'Día A',
    );
    expect(diaA.ejercicios.map((e) => [e.ejercicioBancoId, e.orden])).toEqual([
      [11, 1],
    ]);
    expect(
      diaA.todosLosEjercicios.find((e) => e.id === ejercicio.id)?.eliminado,
    ).toBe(true);
  });

  it('US-06: guardar una rutina sin sus días cargados no los desvincula', async () => {
    const guardada = await guardarRutinaConEstructura();

    const sinEstructura = Rutina.reconstituir({
      id: guardada.id,
      alumnoId: ALUMNO_ID,
      nombre: 'Fuerza renombrada',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
    });
    await repositorio.guardar(sinEstructura);

    const encontrada = (await repositorio.buscarPorId(guardada.id))!;
    expect(encontrada.nombre.valor).toBe('Fuerza renombrada');
    expect(encontrada.dias.map((d) => d.nombre.valor)).toEqual([
      'Día A',
      'Día B',
    ]);
    expect(await contarFilas(guardada.id)).toEqual({ dias: 2, ejercicios: 3 });
  });

  it('US-06: buscarPorId devuelve null si la rutina no existe', async () => {
    const guardada = await guardarRutinaConEstructura();
    await borrarRutinasDelAlumno();

    expect(await repositorio.buscarPorId(guardada.id)).toBeNull();
  });

  it.each([
    ['fuera del rango de integer', 2_147_483_648],
    ['cero', 0],
    ['negativo', -1],
    ['decimal', 1.5],
  ])('US-06: buscarPorId devuelve null con un id %s', async (_caso, id) => {
    await expect(repositorio.buscarPorId(id)).resolves.toBeNull();
  });

  describe('configuración semanal (US-07)', () => {
    // Rutina con estructura, series de 2 ejercicios y RIR de las semanas 1 y 2.
    const guardarConfiguracion = async () => {
      const guardada = await guardarRutinaConEstructura();
      const [primero, segundo] = diaPorNombre(guardada, 'Día A').ejercicios;
      guardada.configurarSeries(primero.id!, 1, [12, 10], HOY);
      guardada.configurarSeries(primero.id!, 2, [8], HOY);
      guardada.configurarSeries(segundo.id!, 1, [15], HOY);
      guardada.configurarRir(1, 3, HOY);
      guardada.configurarRir(2, 2, HOY);
      const conConfiguracion = await repositorio.guardar(guardada);
      return {
        rutina: conConfiguracion,
        primeroId: primero.id!,
        segundoId: segundo.id!,
      };
    };

    const ejercicioDe = (rutina: Rutina, id: number) =>
      rutina.dias.flatMap((d) => d.ejercicios).find((e) => e.id === id)!;

    it('US-07: guarda las series y el RIR y buscarPorId los trae', async () => {
      const { rutina, primeroId, segundoId } = await guardarConfiguracion();

      const encontrada = (await repositorio.buscarPorId(rutina.id))!;

      expect(ejercicioDe(encontrada, primeroId).seriesDeSemana(1)).toEqual([
        { numero: 1, repeticiones: 12 },
        { numero: 2, repeticiones: 10 },
      ]);
      expect(ejercicioDe(encontrada, primeroId).seriesDeSemana(2)).toEqual([
        { numero: 1, repeticiones: 8 },
      ]);
      expect(ejercicioDe(encontrada, segundoId).seriesDeSemana(1)).toEqual([
        { numero: 1, repeticiones: 15 },
      ]);
      expect(encontrada.rirDeSemana(1)).toBe(3);
      expect(encontrada.rirDeSemana(2)).toBe(2);
      expect(encontrada.rirDeSemana(3)).toBeNull();
    });

    it('US-07: buscarPorAlumno y buscarPublicadasPorAlumno traen la configuración', async () => {
      const { rutina, primeroId } = await guardarConfiguracion();
      await repositorio.guardar(rutina.publicar('2026-12-14', true));

      const [porAlumno] = await repositorio.buscarPorAlumno(ALUMNO_ID);
      const [publicada] =
        await repositorio.buscarPublicadasPorAlumno(ALUMNO_ID);

      for (const encontrada of [porAlumno, publicada]) {
        expect(
          ejercicioDe(encontrada, primeroId).seriesDeSemana(1),
        ).toHaveLength(2);
        expect(encontrada.rirDeSemana(1)).toBe(3);
      }
    });

    it('US-07: reemplazar actualiza las series que siguen, inserta las nuevas y borra las que sobran', async () => {
      const { rutina, primeroId } = await guardarConfiguracion();
      const antes = (await filasSemanales(rutina.id)).series;

      const cargada = (await repositorio.buscarPorId(rutina.id))!;
      cargada.configurarSeries(primeroId, 1, [20, 18, 16], HOY);
      cargada.configurarSeries(primeroId, 2, [], HOY);
      await repositorio.guardar(cargada);

      // Antes: [semana 1 n1, semana 1 n2, semana 2 n1] del primero y la del segundo.
      const { series } = await filasSemanales(rutina.id);
      expect(
        series.map(({ semana, numero, repeticiones }) => [
          semana,
          numero,
          repeticiones,
        ]),
      ).toEqual([
        [1, 1, 20],
        [1, 2, 18],
        [1, 3, 16],
        [1, 1, 15],
      ]);
      // Las series 1 y 2 de la semana 1 conservan su fila; la 3 es nueva.
      expect(series.map(({ id }) => id)).toEqual([
        antes[0].id,
        antes[1].id,
        expect.any(Number),
        antes[3].id,
      ]);
      // La serie de la semana 2 se borró de verdad.
      expect(series.some(({ id }) => id === antes[2].id)).toBe(false);
    });

    it('US-07: repetir el mismo envío no cambia las filas', async () => {
      const { rutina, primeroId } = await guardarConfiguracion();
      const antes = await filasSemanales(rutina.id);

      const cargada = (await repositorio.buscarPorId(rutina.id))!;
      cargada.configurarSeries(primeroId, 1, [12, 10], HOY);
      cargada.configurarRir(1, 3, HOY);
      await repositorio.guardar(cargada);

      expect(await filasSemanales(rutina.id)).toEqual(antes);
    });

    it('US-07: borrar el RIR deja la fila de la semana con NULL', async () => {
      const { rutina } = await guardarConfiguracion();
      const antes = (await filasSemanales(rutina.id)).semanas;

      const cargada = (await repositorio.buscarPorId(rutina.id))!;
      cargada.configurarRir(1, null, HOY);
      await repositorio.guardar(cargada);

      expect((await filasSemanales(rutina.id)).semanas).toEqual([
        { id: antes[0].id, numero: 1, rir: null },
        { id: antes[1].id, numero: 2, rir: 2 },
      ]);
      expect(
        (await repositorio.buscarPorId(rutina.id))!.rirDeSemana(1),
      ).toBeNull();
    });

    it('US-07: descartar semanas borra sus series y deja su RIR en NULL', async () => {
      const { rutina } = await guardarConfiguracion();

      const cargada = (await repositorio.buscarPorId(rutina.id))!;
      cargada.descartarSemanasPosteriores(1);
      await repositorio.guardar(cargada);

      const { series, semanas } = await filasSemanales(rutina.id);
      expect(series.every(({ semana }) => semana === 1)).toBe(true);
      expect(series).toHaveLength(3);
      expect(semanas.map(({ numero, rir }) => [numero, rir])).toEqual([
        [1, 3],
        [2, null],
      ]);
    });

    it('US-07: guardar otra modificación de la rutina no borra la configuración', async () => {
      const { rutina } = await guardarConfiguracion();
      const antes = await filasSemanales(rutina.id);

      const cargada = (await repositorio.buscarPorId(rutina.id))!;
      cargada.modificarDia(
        diaPorNombre(cargada, 'Día A').id,
        { nombre: 'Día X' },
        HOY,
      );
      await repositorio.guardar(cargada);

      expect(await filasSemanales(rutina.id)).toEqual(antes);
    });

    it('US-07: guardar una rutina sin su estructura ni semanas cargadas no borra la configuración', async () => {
      const { rutina } = await guardarConfiguracion();
      const antes = await filasSemanales(rutina.id);

      await repositorio.guardar(
        Rutina.reconstituir({
          id: rutina.id,
          alumnoId: ALUMNO_ID,
          nombre: 'Fuerza renombrada',
          descripcion: null,
          fechaInicio: null,
          fechaInicioFijada: false,
          duracionSemanas: 4,
          estadoPublicacion: 'BORRADOR',
        }),
      );

      expect(await filasSemanales(rutina.id)).toEqual(antes);
    });
  });
});
