import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { DataSourceOptions } from 'typeorm';

export type Entorno = Record<string, string | undefined>;

const leerRequerida = (entorno: Entorno, clave: string): string => {
  const valor = entorno[clave];
  if (valor === undefined || valor.trim() === '') {
    throw new Error(`Falta la variable de entorno ${clave}.`);
  }
  return valor;
};

const leerPuerto = (entorno: Entorno): number => {
  const valor = leerRequerida(entorno, 'DB_PORT');
  const puerto = Number.parseInt(valor, 10);
  if (!Number.isInteger(puerto)) {
    throw new Error(
      `La variable de entorno DB_PORT debe ser un número entero.`,
    );
  }
  return puerto;
};

const leerBooleano = (entorno: Entorno, clave: string): boolean => {
  const valor = leerRequerida(entorno, clave);
  if (valor === 'true') return true;
  if (valor === 'false') return false;
  throw new Error(`La variable de entorno ${clave} debe ser "true" o "false".`);
};

export const leerEntornoBaseDatos = (
  leer: (clave: string) => string | undefined,
): Entorno => ({
  DB_HOST: leer('DB_HOST'),
  DB_PORT: leer('DB_PORT'),
  DB_USER: leer('DB_USER'),
  DB_PASSWORD: leer('DB_PASSWORD'),
  DB_NAME: leer('DB_NAME'),
  DB_SYNCHRONIZE: leer('DB_SYNCHRONIZE'),
});

export const construirOpcionesDataSource = (
  entorno: Entorno,
): DataSourceOptions => ({
  type: 'postgres',
  host: leerRequerida(entorno, 'DB_HOST'),
  port: leerPuerto(entorno),
  username: leerRequerida(entorno, 'DB_USER'),
  password: leerRequerida(entorno, 'DB_PASSWORD'),
  database: leerRequerida(entorno, 'DB_NAME'),
  synchronize: leerBooleano(entorno, 'DB_SYNCHRONIZE'),
});

export const construirOpcionesTypeOrm = (
  entorno: Entorno,
): TypeOrmModuleOptions => ({
  ...construirOpcionesDataSource(entorno),
  autoLoadEntities: true,
});
