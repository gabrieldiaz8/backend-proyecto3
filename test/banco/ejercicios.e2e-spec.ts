import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In, Repository } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { EjercicioBancoRepository } from '../../src/modules/banco/domain/ejercicio-banco.repository';
import { EjercicioBanco } from '../../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import {
  ERROR_SESION_REQUERIDA,
  ERROR_SIN_PERMISO_ROL,
} from '../../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../../src/modules/common/http/configurar-app';

jest.setTimeout(30000);

const SUFIJO = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;
const GRUPO = `Grupo E2E ${SUFIJO}`;
const OTRO_GRUPO = `Otro Grupo E2E ${SUFIJO}`;
const NOMBRE_A = `Ejercicio A ${SUFIJO}`;
const NOMBRE_B = `Ejercicio B ${SUFIJO}`;
const NOMBRE_C = `Ejercicio C ${SUFIJO}`;

const GRUPO_ADAPTER = `Grupo adaptador ${SUFIJO}`;
const PORCENTAJE = `Press 100% ${SUFIJO}`;
const PORCENTAJE_CONTROL = `Press 100X ${SUFIJO}`;
const GUION_BAJO = `Rem_o ${SUFIJO}`;
const GUION_BAJO_CONTROL = `Remao ${SUFIJO}`;
const BARRA_INVERTIDA = `Rem \\ ${SUFIJO}`;
const BARRA_INVERTIDA_CONTROL = `Rem sin guion ${SUFIJO}`;

const BUSQUEDA_PORCENTAJE = `100% ${SUFIJO}`;
const BUSQUEDA_GUION = `m_o ${SUFIJO}`;
const BUSQUEDA_BARRA = `\\ ${SUFIJO}`;

const ID_INEXISTENTE = -999999;

describe('Ejercicios (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let tokenEntrenador: string;
  let tokenAlumno: string;
  let adaptador: EjercicioBancoRepository;
  const ids: number[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    adaptador = app.get(EjercicioBancoRepository);
    const jwtService = app.get(JwtService);
    tokenEntrenador = jwtService.sign({
      sub: 900001,
      rol: 'ENTRENADOR',
      usuario_id: 900001,
    });
    tokenAlumno = jwtService.sign({
      sub: 900002,
      rol: 'ALUMNO',
      usuario_id: 900002,
    });

    const repositorio = dataSource.getRepository(EjercicioBanco);
    const guardados = await repositorio.save([
      repositorio.create({ nombre: NOMBRE_B, grupoMuscular: GRUPO }),
      repositorio.create({ nombre: NOMBRE_A, grupoMuscular: GRUPO }),
      repositorio.create({ nombre: NOMBRE_C, grupoMuscular: OTRO_GRUPO }),
      repositorio.create({ nombre: PORCENTAJE, grupoMuscular: GRUPO_ADAPTER }),
      repositorio.create({
        nombre: PORCENTAJE_CONTROL,
        grupoMuscular: GRUPO_ADAPTER,
      }),
      repositorio.create({ nombre: GUION_BAJO, grupoMuscular: GRUPO_ADAPTER }),
      repositorio.create({
        nombre: GUION_BAJO_CONTROL,
        grupoMuscular: GRUPO_ADAPTER,
      }),
      repositorio.create({
        nombre: BARRA_INVERTIDA,
        grupoMuscular: GRUPO_ADAPTER,
      }),
      repositorio.create({
        nombre: BARRA_INVERTIDA_CONTROL,
        grupoMuscular: GRUPO_ADAPTER,
      }),
    ]);
    ids.push(...guardados.map((ejercicio) => ejercicio.id));
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized && ids.length > 0) {
        await dataSource.getRepository(EjercicioBanco).delete({ id: In(ids) });
      }
    } finally {
      await app?.close();
    }
  });

  const get = (ruta: string, token?: string) => {
    const pedido = request(app.getHttpServer()).get(ruta);
    return token ? pedido.set('Authorization', `Bearer ${token}`) : pedido;
  };

  it('US-04: sin token responde 401', async () => {
    await get('/api/ejercicios')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
  });

  it('US-04: un ALUMNO recibe 403', async () => {
    await get('/api/ejercicios', tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  it('US-04: filtra por grupo, devuelve snake_case y ordena por nombre', async () => {
    const respuesta = await get(
      `/api/ejercicios?grupo_muscular=${encodeURIComponent(GRUPO)}`,
      tokenEntrenador,
    ).expect(200);
    const cuerpo = respuesta.body as Array<Record<string, unknown>>;

    expect(cuerpo.map((ejercicio) => ejercicio.nombre)).toEqual([
      NOMBRE_A,
      NOMBRE_B,
    ]);
    const primero = cuerpo[0];
    expect(primero.nombre).toBe(NOMBRE_A);
    expect(primero.grupo_muscular).toBe(GRUPO);
    expect(typeof primero.id).toBe('number');
    expect(Object.keys(primero).sort()).toEqual([
      'grupo_muscular',
      'id',
      'nombre',
    ]);
  });

  it('US-04: busca por nombre parcial sin distinguir mayúsculas', async () => {
    const respuesta = await get(
      `/api/ejercicios?nombre=${encodeURIComponent(
        `A ${SUFIJO}`.toUpperCase(),
      )}`,
      tokenEntrenador,
    ).expect(200);
    const cuerpo = respuesta.body as Array<{ nombre: string }>;

    expect(cuerpo.map((ejercicio) => ejercicio.nombre)).toEqual([NOMBRE_A]);
  });

  it('US-04: el grupo muscular se compara por igualdad exacta', async () => {
    const respuesta = await get(
      `/api/ejercicios?grupo_muscular=${encodeURIComponent(
        GRUPO.toLowerCase(),
      )}`,
      tokenEntrenador,
    ).expect(200);

    expect(respuesta.body).toEqual([]);
  });

  it('US-04: lista grupos distintos y ordenados', async () => {
    const respuesta = await get(
      '/api/grupos-musculares',
      tokenEntrenador,
    ).expect(200);
    const cuerpo = respuesta.body as string[];

    expect(Array.isArray(cuerpo)).toBe(true);
    expect(cuerpo).toContain(GRUPO);
    expect(cuerpo).toContain(OTRO_GRUPO);
    expect(new Set(cuerpo).size).toBe(cuerpo.length);
    expect(cuerpo.indexOf(GRUPO)).toBeLessThan(cuerpo.indexOf(OTRO_GRUPO));
    for (const grupo of cuerpo) {
      expect(typeof grupo).toBe('string');
    }
  });

  it('US-04: los grupos también exigen ENTRENADOR', async () => {
    await get('/api/grupos-musculares')
      .expect(401)
      .expect({ error: ERROR_SESION_REQUERIDA });
    await get('/api/grupos-musculares', tokenAlumno)
      .expect(403)
      .expect({ error: ERROR_SIN_PERMISO_ROL });
  });

  describe('TypeOrmEjercicioBancoRepository (base real)', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('US-04: escapa el % en ILIKE y encuentra solo el nombre literal', async () => {
      const resultado = await adaptador.buscar({
        nombre: BUSQUEDA_PORCENTAJE,
      });
      const nombres = resultado.map((ejercicio) => ejercicio.nombre);

      expect(nombres).toContain(PORCENTAJE);
      expect(nombres).not.toContain(PORCENTAJE_CONTROL);
    });

    it('US-04: escapa el _ en ILIKE y encuentra solo el nombre literal', async () => {
      const resultado = await adaptador.buscar({ nombre: BUSQUEDA_GUION });
      const nombres = resultado.map((ejercicio) => ejercicio.nombre);

      expect(nombres).toContain(GUION_BAJO);
      expect(nombres).not.toContain(GUION_BAJO_CONTROL);
    });

    it('US-04: escapa la barra invertida literal en ILIKE', async () => {
      const resultado = await adaptador.buscar({ nombre: BUSQUEDA_BARRA });
      const nombres = resultado.map((ejercicio) => ejercicio.nombre);

      expect(nombres).toContain(BARRA_INVERTIDA);
      expect(nombres).not.toContain(BARRA_INVERTIDA_CONTROL);
    });

    it('US-04: obtenerPorIds([]) no consulta la base y devuelve []', async () => {
      const espiaFind = jest.spyOn(Repository.prototype, 'find');

      const resultado = await adaptador.obtenerPorIds([]);

      expect(resultado).toEqual([]);
      expect(espiaFind).not.toHaveBeenCalled();
    });

    it('US-04: obtenerPorIds con ids no vacíos sí consulta la base', async () => {
      const espiaFind = jest.spyOn(Repository.prototype, 'find');

      const resultado = await adaptador.obtenerPorIds([ids[0]]);

      expect(espiaFind).toHaveBeenCalledTimes(1);
      expect(resultado.map((ejercicio) => ejercicio.id)).toEqual([ids[0]]);
    });

    it('US-04: obtenerPorIds descarta repetidos y omite inexistentes', async () => {
      const resultado = await adaptador.obtenerPorIds([
        ids[0],
        ids[0],
        ids[1],
        ID_INEXISTENTE,
      ]);
      const idsDevueltos = resultado
        .map((ejercicio) => ejercicio.id)
        .sort((a, b) => a - b);
      const idsEsperados = [ids[0], ids[1]].sort((a, b) => a - b);

      expect(idsDevueltos).toEqual(idsEsperados);
      expect(new Set(idsDevueltos).size).toBe(idsDevueltos.length);
      expect(idsDevueltos).not.toContain(ID_INEXISTENTE);
    });

    it('US-04: obtenerPorIds devuelve el dominio con camelCase', async () => {
      const resultado = await adaptador.obtenerPorIds([ids[0]]);

      expect(resultado[0].grupoMuscular).toBe(GRUPO);
      expect(resultado[0]).not.toHaveProperty('grupo_muscular');
    });
  });
});
