import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BancoModule } from './modules/banco/banco.module';
import { CommonModule } from './modules/common/common.module';
import {
  construirOpcionesTypeOrm,
  leerEntornoBaseDatos,
} from './modules/common/config/typeorm.config';
import { IdentidadModule } from './modules/identidad/identidad.module';
import { PlanificacionModule } from './modules/planificacion/planificacion.module';
import { RegistroModule } from './modules/registro/registro.module';
import { SeguimientoModule } from './modules/seguimiento/seguimiento.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        construirOpcionesTypeOrm(
          leerEntornoBaseDatos((clave) => configService.get<string>(clave)),
        ),
    }),
    CommonModule,
    IdentidadModule,
    BancoModule,
    PlanificacionModule,
    RegistroModule,
    SeguimientoModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
