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
import { DiaEntrenamiento } from '../modules/planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../modules/planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../modules/planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../modules/planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../modules/planificacion/infrastructure/entities/serie-planificada.entity';
import { RegistroEntrenamientoEntity } from '../modules/registro/infrastructure/entities/registro-entrenamiento.entity';
import { RegistroEjercicioEntity } from '../modules/registro/infrastructure/entities/registro-ejercicio.entity';
import { SerieRealizadaEntity } from '../modules/registro/infrastructure/entities/serie-realizada.entity';
import { sembrarPlanificacion } from './planificacion.seed';
import { sembrarRegistros } from './registro.seed';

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
    entities: [
      Entrenador, Alumno, Cuenta, EjercicioBanco,
      Rutina, DiaEntrenamiento, EjercicioRutina, SemanaRutina, SeriePlanificada,
      RegistroEntrenamientoEntity, RegistroEjercicioEntity, SerieRealizadaEntity,
    ],
    synchronize: false,
    ...(process.env.DB_SSL === 'true' ? { ssl: true } : {}),
  });
};

const mostrarErrorSeguro = (error: unknown): void => {
  const errorPostgres = error as ErrorPostgres;
  const codigo = errorPostgres.driverError?.code ?? 'desconocido';
  const restriccion =
    errorPostgres.driverError?.constraint ?? 'sin constraint';

  const mensaje = error instanceof Error ? error.message : 'Error desconocido';
  const secreto = process.env.DB_PASSWORD;
  const seguro = secreto ? mensaje.replaceAll(secreto, '[oculto]') : mensaje;
  console.error(`Falló la semilla: ${seguro} code=${codigo} constraint=${restriccion}`);
};

const main = async (): Promise<void> => {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PRODUCTION !== 'true') {
    throw new Error('La semilla en producción requiere SEED_ALLOW_PRODUCTION=true.');
  }

  const dataSource = crearDataSource();

  try {
    await dataSource.initialize();

    await dataSource.transaction(async (manager) => {
      await sembrarIdentidad(manager, new HashService());

      const ejerciciosNuevos = await sembrarBanco(manager);
      console.log(`Semilla del banco: ${ejerciciosNuevos} ejercicios nuevos.`);

      if (process.argv.includes('--demo')) {
        const rutinas = await sembrarPlanificacion(manager);
        const registros = await sembrarRegistros(manager, rutinas);
        console.log(`Demostración: ${rutinas.length} rutinas publicadas nuevas y ${registros} registros nuevos.`);
      }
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
    if (dataSource.isInitialized) await dataSource.destroy();
  }
};

void main().catch((error: unknown) => {
  const mensaje =
    error instanceof Error ? error.message : 'Error desconocido.';
  console.error(mensaje);
  process.exitCode = 1;
});
