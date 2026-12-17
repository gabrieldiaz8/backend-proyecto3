import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { TokenService } from '../../src/modules/identidad/infrastructure/security/token.service';

jest.setTimeout(30000);

const SUFIJO = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

describe('Alumnos (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenadorA: string;
  let tokenEntrenadorSinAlumnos: string;
  let tokenAlumno: string;

  let entrenadorA: Entrenador;
  let entrenadorB: Entrenador;
  let entrenadorSinAlumnos: Entrenador;

  let alumnoAcosta: Alumno;
  let alumnoMoraAna: Alumno;
  let alumnoMoraBruno: Alumno;
  let alumnoZeta: Alumno;
  let alumnoDeB: Alumno;

  const idsEntrenadores: number[] = [];
  const idsAlumnos: number[] = [];

  const get = (ruta: string, token?: string) => {
    const req = request(app.getHttpServer()).get(ruta);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    const tokenService = app.get(TokenService);

    const repoEntrenador = dataSource.getRepository(Entrenador);
    const repoAlumno = dataSource.getRepository(Alumno);

    entrenadorA = await repoEntrenador.save(
      repoEntrenador.create({
        nombre: 'Entrenador',
        apellido: `A-${SUFIJO}`,
      }),
    );
    entrenadorB = await repoEntrenador.save(
      repoEntrenador.create({
        nombre: 'Entrenador',
        apellido: `B-${SUFIJO}`,
      }),
    );
    entrenadorSinAlumnos = await repoEntrenador.save(
      repoEntrenador.create({
        nombre: 'Entrenador',
        apellido: `C-${SUFIJO}`,
      }),
    );
    idsEntrenadores.push(
      entrenadorA.id,
      entrenadorB.id,
      entrenadorSinAlumnos.id,
    );

    // Apellidos sin tildes y orden fijo (Acosta, Mora, Zeta); sufijo en nombre para no alterar orden.
    alumnoZeta = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Zoe-${SUFIJO}`,
        apellido: 'Zeta',
        dni: `7${Date.now().toString().slice(-7)}`,
        entrenador: entrenadorA,
      }),
    );
    alumnoAcosta = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Ana-${SUFIJO}`,
        apellido: 'Acosta',
        dni: `6${Date.now().toString().slice(-7)}`,
        entrenador: entrenadorA,
      }),
    );
    alumnoMoraBruno = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Bruno-${SUFIJO}`,
        apellido: 'Mora',
        dni: `5${Date.now().toString().slice(-7)}`,
        entrenador: entrenadorA,
      }),
    );
    alumnoMoraAna = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Ana-${SUFIJO}`,
        apellido: 'Mora',
        dni: `4${Date.now().toString().slice(-7)}`,
        entrenador: entrenadorA,
      }),
    );
    alumnoDeB = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Otro-${SUFIJO}`,
        apellido: 'Bello',
        dni: `3${Date.now().toString().slice(-7)}`,
        entrenador: entrenadorB,
      }),
    );
    idsAlumnos.push(
      alumnoZeta.id,
      alumnoAcosta.id,
      alumnoMoraBruno.id,
      alumnoMoraAna.id,
      alumnoDeB.id,
    );

    tokenEntrenadorA = tokenService.firmar({
      sub: 900100,
      rol: 'ENTRENADOR',
      usuario_id: entrenadorA.id,
    });
    tokenEntrenadorSinAlumnos = tokenService.firmar({
      sub: 900101,
      rol: 'ENTRENADOR',
      usuario_id: entrenadorSinAlumnos.id,
    });
    tokenAlumno = tokenService.firmar({
      sub: 900102,
      rol: 'ALUMNO',
      usuario_id: alumnoDeB.id,
    });
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        if (idsAlumnos.length > 0) {
          await dataSource.getRepository(Alumno).delete(idsAlumnos);
        }
        if (idsEntrenadores.length > 0) {
          await dataSource.getRepository(Entrenador).delete(idsEntrenadores);
        }
      }
    } finally {
      await app?.close();
    }
  });

  it('US-02: el entrenador ve solo sus alumnos', async () => {
    const respuesta = await get('/api/alumnos', tokenEntrenadorA).expect(200);
    const cuerpo = respuesta.body as Array<{ id: number }>;

    const ids = cuerpo.map((a) => a.id);
    expect(ids).toEqual([
      alumnoAcosta.id,
      alumnoMoraAna.id,
      alumnoMoraBruno.id,
      alumnoZeta.id,
    ]);
    expect(ids).not.toContain(alumnoDeB.id);
  });

  it('US-02: devuelve los alumnos ordenados por apellido y nombre', async () => {
    const respuesta = await get('/api/alumnos', tokenEntrenadorA).expect(200);
    const cuerpo = respuesta.body as Array<{
      id: number;
      nombre: string;
      apellido: string;
    }>;

    expect(cuerpo.map((a) => [a.apellido, a.nombre, a.id])).toEqual([
      ['Acosta', `Ana-${SUFIJO}`, alumnoAcosta.id],
      ['Mora', `Ana-${SUFIJO}`, alumnoMoraAna.id],
      ['Mora', `Bruno-${SUFIJO}`, alumnoMoraBruno.id],
      ['Zeta', `Zoe-${SUFIJO}`, alumnoZeta.id],
    ]);
  });

  it('US-02: la respuesta no expone dni ni datos de cuenta', async () => {
    const respuesta = await get('/api/alumnos', tokenEntrenadorA).expect(200);
    const cuerpo = respuesta.body as Array<Record<string, unknown>>;

    expect(cuerpo).toHaveLength(4);
    for (const alumno of cuerpo) {
      expect(Object.keys(alumno).sort()).toEqual(['apellido', 'id', 'nombre']);
      expect(alumno).not.toHaveProperty('dni');
      expect(alumno).not.toHaveProperty('entrenadorId');
      expect(alumno).not.toHaveProperty('tieneCuenta');
      expect(alumno).not.toHaveProperty('correo');
      expect(alumno).not.toHaveProperty('contrasenaHash');
    }
  });

  it('US-02: un entrenador sin alumnos recibe 200 y lista vacía', async () => {
    const respuesta = await get(
      '/api/alumnos',
      tokenEntrenadorSinAlumnos,
    ).expect(200);

    expect(respuesta.body).toEqual([]);
  });

  it('US-02: ignora alumno_id y entrenador_id ajeno en la query', async () => {
    const respuesta = await get(
      `/api/alumnos?alumno_id=${alumnoDeB.id}&entrenador_id=${entrenadorB.id}`,
      tokenEntrenadorA,
    ).expect(200);
    const cuerpo = respuesta.body as Array<{ id: number }>;

    expect(cuerpo.map((a) => a.id)).toEqual([
      alumnoAcosta.id,
      alumnoMoraAna.id,
      alumnoMoraBruno.id,
      alumnoZeta.id,
    ]);
  });

  it('US-02: un alumno recibe 403', async () => {
    await get('/api/alumnos', tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it('US-02: sin token recibe 401', async () => {
    await get('/api/alumnos')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });
});
