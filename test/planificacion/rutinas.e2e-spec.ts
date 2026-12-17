import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../../src/app.module';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../src/modules/common/domain/mensajes-error';
import { MENSAJE_SOLO_ELIMINAR_RUTINA_BORRADOR } from '../../src/modules/planificacion/domain/errors/rutina.errors';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../../src/modules/identidad/infrastructure/security/token.service';
import { Reloj } from '../../src/modules/common/domain/reloj';
import { sumarDias } from '../../src/modules/planificacion/domain/fecha-calendario';
import { RutinaRepository } from '../../src/modules/planificacion/domain/rutina.repository';
import { DiaEntrenamiento } from '../../src/modules/planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../../src/modules/planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../../src/modules/planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../../src/modules/planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../../src/modules/planificacion/infrastructure/entities/serie-planificada.entity';

jest.setTimeout(30000);

// No numérico, para no chocar con DNIs reales ni de la semilla.
const PREFIJO_DNI = `r${Math.floor(Math.random() * 1_000_000)
  .toString()
  .padStart(6, '0')}`;
const ID_FUERA_DE_RANGO = 2_147_483_648;

describe('Rutinas (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenEntrenadorAjeno: string;
  let tokenAlumno: string;
  let idAlumnoPropio: number;
  let idAlumnoAjeno: number;
  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];

  const crearEntrenadorConAlumno = async (
    sufijo: string,
  ): Promise<{ idEntrenador: number; idAlumno: number }> => {
    const entrenador = await dataSource
      .getRepository(Entrenador)
      .save({ nombre: 'E2E', apellido: `Entrenador ${sufijo}` });
    idsEntrenadores.push(entrenador.id);

    const alumno = await dataSource.getRepository(Alumno).save({
      nombre: 'E2E',
      apellido: `Alumno ${sufijo}`,
      dni: `${PREFIJO_DNI}${sufijo}`,
      entrenador,
    });
    idsAlumnos.push(alumno.id);

    return { idEntrenador: entrenador.id, idAlumno: alumno.id };
  };

  const borrarRutinas = () =>
    dataSource.getRepository(Rutina).delete({ alumnoId: In(idsAlumnos) });

  const buscarRutinas = () =>
    dataSource.getRepository(Rutina).findBy({ alumnoId: In(idsAlumnos) });

  const crearCuerpo = (cambios: Record<string, unknown> = {}) => ({
    alumno_id: idAlumnoPropio,
    nombre: 'Hipertrofia 1',
    descripcion: 'opcional',
    duracion_semanas: 4,
    ...cambios,
  });

  const post = (cuerpo: object, token?: string) => {
    const pedido = request(app.getHttpServer()).post('/api/rutinas');
    if (token) {
      pedido.set('Authorization', `Bearer ${token}`);
    }
    return pedido.send(cuerpo);
  };

  const patchRutina = (rutinaId: number, cuerpo: object, token?: string) => {
    const pedido = request(app.getHttpServer()).patch(
      `/api/rutinas/${rutinaId}`,
    );
    if (token) {
      pedido.set('Authorization', `Bearer ${token}`);
    }
    return pedido.send(cuerpo);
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
    idAlumnoPropio = propio.idAlumno;
    idAlumnoAjeno = ajeno.idAlumno;

    // El guard solo verifica el token: no hacen falta cuentas.
    const tokenService = app.get(TokenService);
    tokenEntrenador = tokenService.firmar({
      sub: 900001,
      rol: 'ENTRENADOR',
      usuario_id: propio.idEntrenador,
    });
    tokenEntrenadorAjeno = tokenService.firmar({
      sub: 900003,
      rol: 'ENTRENADOR',
      usuario_id: ajeno.idEntrenador,
    });
    tokenAlumno = tokenService.firmar({
      sub: 900002,
      rol: 'ALUMNO',
      usuario_id: propio.idAlumno,
    });
  });

  afterEach(async () => {
    await borrarRutinas();
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        await dataSource.getRepository(Alumno).delete({ id: In(idsAlumnos) });
        await dataSource
          .getRepository(Entrenador)
          .delete({ id: In(idsEntrenadores) });
      }
    } finally {
      await app?.close();
    }
  });

  it('US-05: crea el borrador, responde 201 y lo guarda sin fechas', async () => {
    const respuesta = await post(crearCuerpo(), tokenEntrenador).expect(201);

    const rutinas = await buscarRutinas();
    expect(rutinas).toHaveLength(1);
    expect(respuesta.body).toEqual({
      id: rutinas[0].id,
      situacion: 'BORRADOR',
    });
    expect(rutinas[0]).toMatchObject({
      alumnoId: idAlumnoPropio,
      nombre: 'Hipertrofia 1',
      descripcion: 'opcional',
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
    });
  });

  it('US-10: modifica los datos y la duración de un borrador', async () => {
    const creada = await post(crearCuerpo(), tokenEntrenador).expect(201);
    const rutinaId = (creada.body as { id: number }).id;

    const respuesta = await patchRutina(
      rutinaId,
      { nombre: 'Fuerza', descripcion: null, duracion_semanas: 8 },
      tokenEntrenador,
    ).expect(200);

    const cuerpo = respuesta.body as {
      id: number;
      nombre: string;
      descripcion: string | null;
      situacion: string;
      duracion_semanas: number;
      fecha_inicio: string | null;
      fecha_fin: string | null;
    };
    expect(cuerpo).toMatchObject({
      id: rutinaId,
      nombre: 'Fuerza',
      descripcion: null,
      situacion: 'BORRADOR',
      duracion_semanas: 8,
      fecha_inicio: null,
      fecha_fin: null,
    });
    const rutina = await dataSource
      .getRepository(Rutina)
      .findOneByOrFail({ id: rutinaId });
    expect(rutina).toMatchObject({
      nombre: 'Fuerza',
      descripcion: null,
      duracionSemanas: 8,
    });
  });

  it('US-10: solo un entrenador puede modificar una rutina', async () => {
    const creada = await post(crearCuerpo(), tokenEntrenador).expect(201);
    const rutinaId = (creada.body as { id: number }).id;

    await patchRutina(rutinaId, { nombre: 'No autorizado' }, tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });

    const rutina = await dataSource
      .getRepository(Rutina)
      .findOneByOrFail({ id: rutinaId });
    expect(rutina.nombre).toBe('Hipertrofia 1');
  });

  it('US-23: elimina definitivamente un borrador propio y responde 204', async () => {
    const creada = await post(crearCuerpo(), tokenEntrenador).expect(201);
    const rutinaId = (creada.body as { id: number }).id;
    const repositorioRutina = dataSource.getRepository(Rutina);
    const rutina = await repositorioRutina.findOneByOrFail({ id: rutinaId });
    const dia = await dataSource.getRepository(DiaEntrenamiento).save({
      rutina,
      nombre: 'Día A',
      orden: 1,
      eliminado: false,
    });
    const ejercicio = await dataSource.getRepository(EjercicioRutina).save({
      dia,
      ejercicioBancoId: 1,
      orden: 1,
      descansoSegundos: null,
      indicaciones: null,
      eliminado: false,
    });
    await dataSource.getRepository(SeriePlanificada).save({
      ejercicio,
      semana: 1,
      numero: 1,
      repeticiones: 10,
    });
    await dataSource.getRepository(SemanaRutina).save({
      rutina,
      numero: 1,
      rir: 2,
    });

    await request(app.getHttpServer())
      .delete(`/api/rutinas/${rutinaId}`)
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(204);

    await expect(
      repositorioRutina.findOneBy({ id: rutinaId }),
    ).resolves.toBeNull();
    await expect(
      dataSource
        .getRepository(DiaEntrenamiento)
        .findBy({ rutina: { id: rutinaId } }),
    ).resolves.toHaveLength(0);
    await expect(
      dataSource
        .getRepository(EjercicioRutina)
        .findBy({ dia: { rutina: { id: rutinaId } } }),
    ).resolves.toHaveLength(0);
    await expect(
      dataSource
        .getRepository(SeriePlanificada)
        .findBy({ ejercicio: { dia: { rutina: { id: rutinaId } } } }),
    ).resolves.toHaveLength(0);
    await expect(
      dataSource
        .getRepository(SemanaRutina)
        .findBy({ rutina: { id: rutinaId } }),
    ).resolves.toHaveLength(0);
  });

  it('US-23: no elimina una rutina publicada', async () => {
    const rutina = await dataSource.getRepository(Rutina).save({
      alumnoId: idAlumnoPropio,
      nombre: 'Publicada',
      descripcion: null,
      fechaInicio: '2026-12-12',
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
    });

    await request(app.getHttpServer())
      .delete(`/api/rutinas/${rutina.id}`)
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(422)
      .expect({ error: MENSAJE_SOLO_ELIMINAR_RUTINA_BORRADOR });

    await expect(
      dataSource.getRepository(Rutina).findOneBy({ id: rutina.id }),
    ).resolves.not.toBeNull();
  });

  it('US-23: no permite eliminar un borrador de otro entrenador', async () => {
    const creada = await post(
      crearCuerpo({ alumno_id: idAlumnoAjeno }),
      tokenEntrenadorAjeno,
    ).expect(201);
    const rutinaId = (creada.body as { id: number }).id;

    await request(app.getHttpServer())
      .delete(`/api/rutinas/${rutinaId}`)
      .set('Authorization', `Bearer ${tokenEntrenador}`)
      .expect(403);

    await expect(
      dataSource.getRepository(Rutina).findOneBy({ id: rutinaId }),
    ).resolves.not.toBeNull();
  });

  it('US-11: reajusta la futura automática y devuelve sus nuevas fechas', async () => {
    const hoy = app.get(Reloj).hoy();
    const repositorio = dataSource.getRepository(Rutina);
    const vigente = await repositorio.save({
      alumnoId: idAlumnoPropio,
      nombre: 'Vigente',
      descripcion: null,
      fechaInicio: hoy,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
    });
    const futura = await repositorio.save({
      alumnoId: idAlumnoPropio,
      nombre: 'Futura',
      descripcion: null,
      fechaInicio: sumarDias(hoy, 28),
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
    });
    const fechaInicioNueva = sumarDias(hoy, 35);

    const respuesta = await patchRutina(
      vigente.id,
      { duracion_semanas: 5 },
      tokenEntrenador,
    ).expect(200);

    const cuerpo = respuesta.body as {
      rutina_futura: {
        id: number;
        fecha_inicio: string;
        fecha_fin: string;
      };
    };
    expect(cuerpo.rutina_futura).toEqual({
      id: futura.id,
      fecha_inicio: fechaInicioNueva,
      fecha_fin: sumarDias(fechaInicioNueva, 27),
    });
    const futuraGuardada = await repositorio.findOneByOrFail({ id: futura.id });
    expect(futuraGuardada.fechaInicio).toBe(fechaInicioNueva);
    expect(futuraGuardada.fechaInicioFijada).toBe(false);
  });

  it.each([
    ['ausente', undefined],
    ['solo espacios', '   '],
  ])(
    'US-05: guarda como null una descripción %s',
    async (_caso, descripcion) => {
      await post(crearCuerpo({ descripcion }), tokenEntrenador).expect(201);

      const [rutina] = await buscarRutinas();
      expect(rutina.descripcion).toBeNull();
    },
  );

  it('US-05: acepta los valores máximos', async () => {
    await post(
      crearCuerpo({
        nombre: 'ñ'.repeat(100),
        descripcion: 'ñ'.repeat(500),
        duracion_semanas: 52,
      }),
      tokenEntrenador,
    ).expect(201);
  });

  it('US-05: ignora la situación y las fechas enviadas en el cuerpo', async () => {
    const respuesta = await post(
      crearCuerpo({
        situacion: 'VIGENTE',
        estado_publicacion: 'PUBLICADA',
        fecha_inicio: '2026-12-01',
        fecha_fin: '2026-12-28',
        fecha_inicio_fijada: true,
      }),
      tokenEntrenador,
    ).expect(201);

    expect(respuesta.body).toMatchObject({ situacion: 'BORRADOR' });
    const [rutina] = await buscarRutinas();
    expect(rutina).toMatchObject({
      fechaInicio: null,
      fechaInicioFijada: false,
      estadoPublicacion: 'BORRADOR',
    });
  });

  it('US-05: sin token responde 401 y no guarda nada', async () => {
    await post(crearCuerpo())
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });

    expect(await buscarRutinas()).toHaveLength(0);
  });

  it('US-05: un ALUMNO recibe 403 y no guarda nada', async () => {
    await post(crearCuerpo(), tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });

    expect(await buscarRutinas()).toHaveLength(0);
  });

  it.each([
    ['ajeno', () => idAlumnoAjeno],
    ['inexistente', () => -1],
    ['con id fuera de rango', () => ID_FUERA_DE_RANGO],
  ])(
    'US-05: un alumno %s responde 403 y no guarda nada',
    async (_caso, obtenerId) => {
      await post(crearCuerpo({ alumno_id: obtenerId() }), tokenEntrenador)
        .expect(403)
        .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });

      expect(await buscarRutinas()).toHaveLength(0);
    },
  );

  it('US-03: buscarPorAlumno trae solo las del alumno, con borradores al final', async () => {
    const insertar = async (
      nombre: string,
      alumnoId: number,
      fechaInicio: string | null,
    ) =>
      dataSource.getRepository(Rutina).save({
        alumnoId,
        nombre,
        fechaInicio,
        duracionSemanas: 4,
        estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
      });
    await insertar('Borrador viejo', idAlumnoPropio, null);
    await insertar('Anterior', idAlumnoPropio, '2026-10-01');
    await insertar('Borrador nuevo', idAlumnoPropio, null);
    await insertar('Última', idAlumnoPropio, '2026-12-01');
    await insertar('Ajena', idAlumnoAjeno, '2026-11-01');

    const rutinas = await app
      .get(RutinaRepository)
      .buscarPorAlumno(idAlumnoPropio);

    expect(
      rutinas.map((rutina) => [
        rutina.nombre.valor,
        rutina.estadoPublicacion,
        rutina.fechaInicio,
      ]),
    ).toEqual([
      ['Última', 'PUBLICADA', '2026-12-01'],
      ['Anterior', 'PUBLICADA', '2026-10-01'],
      ['Borrador nuevo', 'BORRADOR', null],
      ['Borrador viejo', 'BORRADOR', null],
    ]);
  });

  it('US-03: buscarPorAlumno devuelve una lista vacía si no hay rutinas', async () => {
    expect(
      await app.get(RutinaRepository).buscarPorAlumno(idAlumnoPropio),
    ).toEqual([]);
  });

  // Los mensajes van literales para fijar el contrato de la API.
  it.each([
    ['alumno ausente', { alumno_id: undefined }, ERROR_ALUMNO_REQUERIDO],
    ['alumno no numérico', { alumno_id: '3' }, ERROR_ALUMNO_REQUERIDO],
    ['nombre ausente', { nombre: undefined }, 'La rutina necesita un nombre.'],
    ['nombre vacío', { nombre: '' }, 'La rutina necesita un nombre.'],
    ['nombre en blanco', { nombre: '   ' }, 'La rutina necesita un nombre.'],
    [
      'nombre de 101 caracteres',
      { nombre: 'a'.repeat(101) },
      'El nombre no puede superar los 100 caracteres.',
    ],
    [
      'descripción de 501 caracteres',
      { descripcion: 'a'.repeat(501) },
      'La descripción no puede superar los 500 caracteres.',
    ],
    [
      'descripción no string',
      { descripcion: 123 },
      ERROR_VALIDACION_POR_DEFECTO,
    ],
    [
      'duración ausente',
      { duracion_semanas: undefined },
      'La duración debe ser de al menos 1 semana.',
    ],
    [
      'duración 0',
      { duracion_semanas: 0 },
      'La duración debe ser de al menos 1 semana.',
    ],
    [
      'duración decimal',
      { duracion_semanas: 1.5 },
      'La duración debe ser de al menos 1 semana.',
    ],
    [
      'duración de 53 semanas',
      { duracion_semanas: 53 },
      'La duración no puede superar las 52 semanas.',
    ],
  ])(
    'US-05: %s responde 422 y no guarda nada',
    async (_caso, cambios, mensaje) => {
      await post(crearCuerpo(cambios), tokenEntrenador)
        .expect(422)
        .expect({ error: mensaje });

      expect(await buscarRutinas()).toHaveLength(0);
    },
  );
});
