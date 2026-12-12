import { DataSource } from 'typeorm';
import {
  construirOpcionesDataSource,
  leerEntornoBaseDatos,
} from './modules/common/config/typeorm.config';

const entorno = leerEntornoBaseDatos((clave) => process.env[clave]);

const dataSource = new DataSource({
  ...construirOpcionesDataSource(entorno),
  synchronize: false,
  entities: [__dirname + '/modules/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
});

export default dataSource;