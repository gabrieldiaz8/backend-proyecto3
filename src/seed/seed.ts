import { DataSource } from 'typeorm';
import {
  construirOpcionesDataSource,
  leerEntornoBaseDatos,
} from '../modules/common/config/typeorm.config';
import { EjercicioBanco } from '../modules/banco/infrastructure/entities/ejercicio-banco.entity';
import { Alumno } from '../modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../modules/identidad/infrastructure/security/hash.service';
import { sembrarBanco } from './banco.seed';
import { sembrarIdentidad } from './identidad.seed';

type ErrorPostgres = Error & {
  driverError?: {
    code?: string;
    constraint?: string;
  };
};

const MENSAJE_TABLAS_FALTANTES =
  'No existen las tablas. Arrancá la app una vez con DB_SYNCHRONIZE=true para crearlas y volvé a correr "npm run seed".';

const crearDataSource = (): DataSource => {
  const entorno = leerEntornoBaseDatos((clave) => process.env[clave]);

  return new DataSource({
    ...construirOpcionesDataSource(entorno),
    entities: [Entrenador, Alumno, Cuenta, EjercicioBanco],
    synchronize: false,
  });
};

const mostrarErrorSeguro = (error: unknown): void => {
  const errorPostgres = error as ErrorPostgres;
  const codigo = errorPostgres.driverError?.code ?? 'desconocido';
  const restriccion =
    errorPostgres.driverError?.constraint ?? 'sin constraint';

  console.error(
    `Falló la semilla. code=${codigo} constraint=${restriccion}`,
  );
};

const main = async (): Promise<void> => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('La semilla no se ejecuta con NODE_ENV=production.');
  }

  const dataSource = crearDataSource();

  try {
    await dataSource.initialize();

    await dataSource.transaction(async (manager) => {
      await sembrarIdentidad(manager, new HashService());

      const ejerciciosNuevos = await sembrarBanco(manager);
      console.log(`Semilla del banco: ${ejerciciosNuevos} ejercicios nuevos.`);

      // Punto de extensión: al sumar una semilla de otra área, agregá también
      // sus entidades a la lista del DataSource de este archivo.
    });

    console.log('Semilla completada.');
  } catch (error) {
    const errorPostgres = error as ErrorPostgres;

    if (errorPostgres.driverError?.code === '42P01') {
      console.error(MENSAJE_TABLAS_FALTANTES);
    } else {
      mostrarErrorSeguro(error);
    }

    process.exitCode = 1;
  } finally {
    await dataSource.destroy();
  }
};

void main().catch((error: unknown) => {
  const mensaje =
    error instanceof Error ? error.message : 'Error desconocido.';
  console.error(mensaje);
  process.exitCode = 1;
});
