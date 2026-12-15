import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { Rutina } from '../../src/modules/planificacion/domain/rutina';
import { RutinaRepository } from '../../src/modules/planificacion/domain/rutina.repository';
import { NombresDiasService } from '../../src/modules/planificacion/infrastructure/services/nombres-dias.service';

jest.setTimeout(30000);

const HOY = '2026-12-11';
// Rutina guarda al alumno solo por id: un id alto evita chocar con datos reales.
const ALUMNO_ID = 2_000_000_000 + Math.floor(Math.random() * 100_000_000);

describe('NombresDiasService con PostgreSQL (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let repositorio: RutinaRepository;
  let servicio: NombresDiasService;

  const borrarRutinasDelAlumno = async () => {
    await dataSource.query(
      `DELETE FROM dia_entrenamiento WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = $1)`,
      [ALUMNO_ID],
    );
    await dataSource.query('DELETE FROM rutina WHERE alumno_id = $1', [
      ALUMNO_ID,
    ]);
  };

  // Borrador "Fuerza" con "Día A" y "Día B"; devuelve los ids de los días.
  const guardarRutinaConDias = async () => {
    const borrador = Rutina.crearBorrador({
      alumnoId: ALUMNO_ID,
      nombre: 'Fuerza',
      duracionSemanas: 4,
    });
    borrador.agregarDia('Día A', HOY);
    borrador.agregarDia('Día B', HOY);
    const guardada = await repositorio.guardar(borrador);
    const [diaA, diaB] = guardada.dias.map((dia) => dia.id as number);
    return { guardada, diaA, diaB };
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    repositorio = app.get(RutinaRepository);
    servicio = app.get(NombresDiasService);
  });

  afterEach(async () => {
    await borrarRutinasDelAlumno();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('devuelve el nombre de cada día de entrenamiento y el de su rutina', async () => {
    const { diaA, diaB } = await guardarRutinaConDias();

    expect(await servicio.obtenerNombresPorDiaIds([diaB, diaA])).toEqual([
      { diaId: diaA, nombreDia: 'Día A', nombreRutina: 'Fuerza' },
      { diaId: diaB, nombreDia: 'Día B', nombreRutina: 'Fuerza' },
    ]);
  });

  it('incluye un día quitado de la rutina', async () => {
    const { guardada, diaA } = await guardarRutinaConDias();
    guardada.quitarDia(diaA, HOY);
    await repositorio.guardar(guardada);

    expect(await servicio.obtenerNombresPorDiaIds([diaA])).toEqual([
      { diaId: diaA, nombreDia: 'Día A', nombreRutina: 'Fuerza' },
    ]);
  });

  it('omite los ids inexistentes y los repetidos, sin fallar con ids enormes', async () => {
    const { diaA } = await guardarRutinaConDias();

    expect(
      await servicio.obtenerNombresPorDiaIds([
        diaA,
        diaA,
        2_147_483_647,
        2_147_483_648,
      ]),
    ).toEqual([{ diaId: diaA, nombreDia: 'Día A', nombreRutina: 'Fuerza' }]);
  });
});
