import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Rutina } from '../src/modules/planificacion/domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../src/modules/planificacion/domain/rutina.repository';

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
});
