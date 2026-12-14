import type { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { configurarApp } from '../src/modules/common/http/configurar-app';

const HOST = '127.0.0.1';
const BASE = 'seguimiento_e51_test';

interface Destino {
  puerto: number;
  clave: string;
  cluster: string;
}

function leerDestino(): Destino {
  const puerto = Number(process.env.SEGUIMIENTO_TEST_PORT);
  const clave = process.env.SEGUIMIENTO_TEST_PASSWORD;
  const cluster = process.env.SEGUIMIENTO_TEST_CLUSTER;
  if (
    !Number.isInteger(puerto) ||
    puerto < 1024 ||
    puerto > 65535 ||
    !clave ||
    clave.length < 24 ||
    !cluster ||
    !/^seguimiento_e51_[a-f0-9]{32}$/.test(cluster)
  ) {
    throw new Error(
      'Configurá el puerto, la clave y el marcador del PostgreSQL descartable de E.5.1.',
    );
  }
  return { puerto, clave, cluster };
}

async function verificarDestino(dataSource: DataSource, cluster: string) {
  const [destino] = await dataSource.query<
    {
      version: number;
      base: string;
      usuario: string;
      cluster: string;
      esquema: string;
      ocupado: boolean;
    }[]
  >(`
    SELECT current_setting('server_version_num')::integer AS version,
           current_database() AS base,
           current_user AS usuario,
           current_setting('cluster_name') AS cluster,
           current_schema() AS esquema,
           EXISTS (
             SELECT 1 FROM pg_catalog.pg_namespace
             WHERE nspname NOT IN ('public', 'information_schema')
               AND nspname !~ '^pg_'
             UNION ALL
             SELECT 1 FROM pg_catalog.pg_class
             WHERE relnamespace = 'public'::regnamespace
           ) AS ocupado
  `);
  if (
    !destino ||
    Math.floor(destino.version / 10000) !== 16 ||
    destino.base !== BASE ||
    destino.usuario !== BASE ||
    destino.cluster !== cluster ||
    destino.esquema !== 'public' ||
    destino.ocupado
  ) {
    throw new Error(
      'PostgreSQL rechazado: se requiere una base vacía de E.5.1 con el marcador de esta ejecución.',
    );
  }
}

export async function iniciarAppSeguimiento(): Promise<{
  app: INestApplication<App>;
  cerrar: () => Promise<void>;
}> {
  if (process.env.SEGUIMIENTO_TEST_ENABLED !== 'true') {
    throw new Error(
      'La integración de Seguimiento requiere habilitación explícita.',
    );
  }
  const { puerto, clave, cluster } = leerDestino();
  const sonda = new DataSource({
    type: 'postgres',
    host: HOST,
    port: puerto,
    username: BASE,
    password: clave,
    database: BASE,
    connectTimeoutMS: 3000,
    installExtensions: false,
    synchronize: false,
  });
  try {
    await sonda.initialize();
    await verificarDestino(sonda, cluster);
  } finally {
    if (sonda.isInitialized) await sonda.destroy();
  }

  const entorno = {
    DB_HOST: HOST,
    DB_PORT: String(puerto),
    DB_USER: BASE,
    DB_PASSWORD: clave,
    DB_NAME: BASE,
    DB_SYNCHRONIZE: 'false',
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_EXPIRES_IN: '1h',
  };
  const anterior = Object.keys(entorno).map(
    (clave) => [clave, process.env[clave]] as const,
  );
  let modulo: TestingModule | undefined;
  let app: INestApplication<App> | undefined;
  async function cerrar() {
    try {
      if (app) await app.close();
      else if (modulo) await modulo.close();
    } finally {
      for (const [clave, valor] of anterior) {
        if (valor === undefined) delete process.env[clave];
        else process.env[clave] = valor;
      }
    }
  }

  try {
    Object.assign(process.env, entorno);
    // ConfigModule lee el entorno al cargar AppModule.
    const { AppModule } =
      jest.requireActual<typeof import('../src/app.module')>(
        '../src/app.module',
      );
    modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication<INestApplication<App>>();

    const dataSource = app.get(DataSource);
    await verificarDestino(dataSource, cluster);
    await dataSource.synchronize();

    configurarApp(app);
    await app.listen(0, HOST);
    return { app, cerrar };
  } catch (error) {
    await cerrar();
    throw error;
  }
}
