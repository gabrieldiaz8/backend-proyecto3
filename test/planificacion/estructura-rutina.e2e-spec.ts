import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { EjercicioBanco } from '../../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import {
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
} from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../../src/modules/identidad/infrastructure/security/token.service';
import {
  MENSAJE_DESCANSO_INVALIDO,
  MENSAJE_DIA_NO_ENCONTRADO,
  MENSAJE_EJERCICIO_NO_ENCONTRADO,
  MENSAJE_NOMBRE_DIA_REQUERIDO,
  MENSAJE_ORDEN_INVALIDO,
} from '../../src/modules/planificacion/domain/errors/estructura.errors';
import {
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_NO_ENCONTRADA,
} from '../../src/modules/planificacion/domain/errors/rutina.errors';
import { RutinaCompletaDto } from '../../src/modules/planificacion/application/dto/rutina-completa.dto';
import { Rutina } from '../../src/modules/planificacion/infrastructure/entities/rutina.entity';

jest.setTimeout(30000);

// No numérico, para no chocar con DNIs reales ni de la semilla.
const SUFIJO = Math.floor(Math.random() * 1_000_000)
  .toString()
  .padStart(6, '0');

describe('Estructura de la rutina (US-06, e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenOtroEntrenador: string;
  let tokenAlumno: string;
  let idAlumno: number;
  let sentadilla: EjercicioBanco;
  let pressBanca: EjercicioBanco;
  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];

  const crearEntrenadorConAlumno = async (n: string) => {
    const entrenador = await dataSource
      .getRepository(Entrenador)
      .save({ nombre: 'E2E', apellido: `Estructura ${n}` });
    idsEntrenadores.push(entrenador.id);
    const alumno = await dataSource.getRepository(Alumno).save({
      nombre: 'E2E',
      apellido: `Alumno ${n}`,
      dni: `e${SUFIJO}${n}`,
      entrenador,
    });
    idsAlumnos.push(alumno.id);
    return { entrenador, alumno };
  };

  const pedir = (
    metodo: 'get' | 'post' | 'patch' | 'delete',
    ruta: string,
    token: string | null = tokenEntrenador,
  ) => {
    const pedido = request(app.getHttpServer())[metodo](`/api${ruta}`);
    return token ? pedido.set('Authorization', `Bearer ${token}`) : pedido;
  };

  // Borrador guardado directo en la base, para no depender del POST de US-05.
  const crearRutina = async (datos: Partial<Rutina> = {}): Promise<number> => {
    const rutina = await dataSource.getRepository(Rutina).save({
      alumnoId: idAlumno,
      nombre: 'Fuerza',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
      ...datos,
    });
    return rutina.id;
  };

  const agregarDia = async (rutinaId: number, nombre: string) => {
    const respuesta = await pedir('post', `/rutinas/${rutinaId}/dias`)
      .send({ nombre })
      .expect(201);
    return (respuesta.body as { dia_id: number }).dia_id;
  };

  const agregarEjercicio = async (
    rutinaId: number,
    diaId: number,
    cuerpo: object,
  ) => {
    const respuesta = await pedir(
      'post',
      `/rutinas/${rutinaId}/dias/${diaId}/ejercicios`,
    )
      .send(cuerpo)
      .expect(201);
    return (respuesta.body as { ejercicio_rutina_id: number })
      .ejercicio_rutina_id;
  };

  const borrarRutinas = async () => {
    await dataSource.query(
      `DELETE FROM ejercicio_rutina WHERE dia_id IN (
         SELECT d.id FROM dia_entrenamiento d
         JOIN rutina r ON r.id = d.rutina_id WHERE r.alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.query(
      `DELETE FROM dia_entrenamiento WHERE rutina_id IN (
         SELECT id FROM rutina WHERE alumno_id = ANY($1))`,
      [idsAlumnos],
    );
    await dataSource.getRepository(Rutina).delete({ alumnoId: In(idsAlumnos) });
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
    idAlumno = propio.alumno.id;

    const banco = dataSource.getRepository(EjercicioBanco);
    sentadilla = await banco.save({
      nombre: `Sentadilla E2E ${SUFIJO}`,
      grupoMuscular: 'Piernas',
    });
    pressBanca = await banco.save({
      nombre: `Press banca E2E ${SUFIJO}`,
      grupoMuscular: 'Pecho',
    });

    // El guard solo verifica el token: no hacen falta cuentas.
    const tokens = app.get(TokenService);
    tokenEntrenador = tokens.firmar({
      sub: 910001,
      rol: 'ENTRENADOR',
      usuario_id: propio.entrenador.id,
    });
    tokenOtroEntrenador = tokens.firmar({
      sub: 910002,
      rol: 'ENTRENADOR',
      usuario_id: ajeno.entrenador.id,
    });
    tokenAlumno = tokens.firmar({
      sub: 910003,
      rol: 'ALUMNO',
      usuario_id: propio.alumno.id,
    });
  });

  afterEach(async () => {
    await borrarRutinas();
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        await dataSource
          .getRepository(EjercicioBanco)
          .delete({ id: In([sentadilla?.id, pressBanca?.id]) });
        await dataSource.getRepository(Alumno).delete({ id: In(idsAlumnos) });
        await dataSource
          .getRepository(Entrenador)
          .delete({ id: In(idsEntrenadores) });
      }
    } finally {
      await app?.close();
    }
  });

  it('arma la estructura completa y el GET la devuelve sin lo quitado', async () => {
    const rutinaId = await crearRutina();

    const diaPierna = await agregarDia(rutinaId, 'Día Pierna');
    const diaTorso = await agregarDia(rutinaId, 'Día Torso');
    const diaQuitado = await agregarDia(rutinaId, 'Día Quitado');

    await pedir('patch', `/rutinas/${rutinaId}/dias/${diaTorso}`)
      .send({ nombre: 'Día Torso A', orden: 1 })
      .expect(200)
      .expect((r) => expect(r.text).toBe(''));

    const sentadillaId = await agregarEjercicio(rutinaId, diaPierna, {
      ejercicio_id: sentadilla.id,
      descanso_segundos: 120,
    });
    const quitadoId = await agregarEjercicio(rutinaId, diaPierna, {
      ejercicio_id: pressBanca.id,
    });
    await agregarEjercicio(rutinaId, diaTorso, {
      ejercicio_id: pressBanca.id,
      indicaciones: 'Codos a 45°',
    });

    await pedir('patch', `/rutinas/${rutinaId}/ejercicios/${sentadillaId}`)
      .send({ descanso_segundos: 90, indicaciones: 'Bajar lento' })
      .expect(200)
      .expect((r) => expect(r.text).toBe(''));
    await pedir(
      'delete',
      `/rutinas/${rutinaId}/ejercicios/${quitadoId}`,
    ).expect(204);
    await pedir('delete', `/rutinas/${rutinaId}/dias/${diaQuitado}`).expect(
      204,
    );

    const respuesta = await pedir('get', `/rutinas/${rutinaId}`).expect(200);

    expect(respuesta.body).toEqual({
      id: rutinaId,
      alumno_id: idAlumno,
      nombre: 'Fuerza',
      descripcion: null,
      situacion: 'BORRADOR',
      duracion_semanas: 4,
      fecha_inicio: null,
      fecha_fin: null,
      fecha_inicio_fijada: false,
      semanas: [],
      dias: [
        {
          id: diaTorso,
          nombre: 'Día Torso A',
          orden: 1,
          ejercicios: [
            {
              ejercicio_rutina_id: expect.any(Number) as unknown,
              ejercicio: {
                id: pressBanca.id,
                nombre: pressBanca.nombre,
                grupo_muscular: 'Pecho',
              },
              orden: 1,
              descanso_segundos: null,
              indicaciones: 'Codos a 45°',
              semanas: [],
            },
          ],
        },
        {
          id: diaPierna,
          nombre: 'Día Pierna',
          orden: 2,
          ejercicios: [
            {
              ejercicio_rutina_id: sentadillaId,
              ejercicio: {
                id: sentadilla.id,
                nombre: sentadilla.nombre,
                grupo_muscular: 'Piernas',
              },
              orden: 1,
              descanso_segundos: 90,
              indicaciones: 'Bajar lento',
              semanas: [],
            },
          ],
        },
      ],
    });

    // Borrado lógico: las filas siguen, marcadas como eliminadas (RN-09).
    const [fila] = await dataSource.query<{ eliminado: boolean }[]>(
      'SELECT eliminado FROM ejercicio_rutina WHERE id = $1',
      [quitadoId],
    );
    expect(fila.eliminado).toBe(true);
  });

  describe('un error por operación', () => {
    let rutinaId: number;
    let diaId: number;
    let ejercicioId: number;

    beforeEach(async () => {
      rutinaId = await crearRutina();
      diaId = await agregarDia(rutinaId, 'Día A');
      ejercicioId = await agregarEjercicio(rutinaId, diaId, {
        ejercicio_id: sentadilla.id,
      });
    });

    it('agregar un día sin nombre da 422', async () => {
      await pedir('post', `/rutinas/${rutinaId}/dias`)
        .send({ nombre: '' })
        .expect(422)
        .expect({ error: MENSAJE_NOMBRE_DIA_REQUERIDO });
    });

    it('mover un día a un orden inválido da 422', async () => {
      await pedir('patch', `/rutinas/${rutinaId}/dias/${diaId}`)
        .send({ orden: 5 })
        .expect(422)
        .expect({ error: MENSAJE_ORDEN_INVALIDO });
    });

    it('quitar un día inexistente da 404', async () => {
      await pedir('delete', `/rutinas/${rutinaId}/dias/abc`)
        .expect(404)
        .expect({ error: MENSAJE_DIA_NO_ENCONTRADO });
    });

    it('agregar un ejercicio que no está en el banco da 404', async () => {
      await pedir('post', `/rutinas/${rutinaId}/dias/${diaId}/ejercicios`)
        .send({ ejercicio_id: 2_147_483_647 })
        .expect(404)
        .expect({ error: ERROR_EJERCICIO_NO_EXISTE_EN_BANCO });
    });

    it('modificar un ejercicio con un descanso inválido da 422', async () => {
      await pedir('patch', `/rutinas/${rutinaId}/ejercicios/${ejercicioId}`)
        .send({ descanso_segundos: 0 })
        .expect(422)
        .expect({ error: MENSAJE_DESCANSO_INVALIDO });
    });

    it('quitar un ejercicio ya quitado da 404', async () => {
      await pedir(
        'delete',
        `/rutinas/${rutinaId}/ejercicios/${ejercicioId}`,
      ).expect(204);

      await pedir('delete', `/rutinas/${rutinaId}/ejercicios/${ejercicioId}`)
        .expect(404)
        .expect({ error: MENSAJE_EJERCICIO_NO_ENCONTRADO });
    });

    it('el PATCH de un ejercicio ignora un ejercicio_id', async () => {
      await pedir('patch', `/rutinas/${rutinaId}/ejercicios/${ejercicioId}`)
        .send({ ejercicio_id: pressBanca.id })
        .expect(200);

      const respuesta = await pedir('get', `/rutinas/${rutinaId}`).expect(200);
      const cuerpo = respuesta.body as RutinaCompletaDto;
      expect(cuerpo.dias[0].ejercicios[0].ejercicio.id).toBe(sentadilla.id);
    });
  });

  it('sin token responde 401', async () => {
    const rutinaId = await crearRutina();

    await pedir('post', `/rutinas/${rutinaId}/dias`, null)
      .send({ nombre: 'Día A' })
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('un ALUMNO recibe 403', async () => {
    const rutinaId = await crearRutina();

    await pedir('get', `/rutinas/${rutinaId}`, tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it.each([
    ['post', '/dias'],
    ['get', ''],
  ] as const)(
    'con una rutina de un alumno ajeno, %s %s responde 403',
    async (metodo, sufijo) => {
      const rutinaId = await crearRutina();

      await pedir(metodo, `/rutinas/${rutinaId}${sufijo}`, tokenOtroEntrenador)
        .send({ nombre: 'Día A' })
        .expect(403)
        .expect({ error: ERROR_SIN_ACCESO_AL_ALUMNO });
    },
  );

  it.each([['abc'], ['0'], ['2147483648'], ['2147483647']])(
    'el GET con la rutina %s responde 404',
    async (id) => {
      await pedir('get', `/rutinas/${id}`)
        .expect(404)
        .expect({ error: MENSAJE_RUTINA_NO_ENCONTRADA });
    },
  );

  it('sobre una rutina finalizada responde 422 y no guarda', async () => {
    const rutinaId = await crearRutina({
      fechaInicio: '2020-01-06',
      duracionSemanas: 1,
      estadoPublicacion: 'PUBLICADA',
    });

    await pedir('post', `/rutinas/${rutinaId}/dias`)
      .send({ nombre: 'Día A' })
      .expect(422)
      .expect({ error: MENSAJE_RUTINA_FINALIZADA });

    const respuesta = await pedir('get', `/rutinas/${rutinaId}`).expect(200);
    expect(respuesta.body).toMatchObject({ situacion: 'FINALIZADA', dias: [] });
  });
});
