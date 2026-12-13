import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BancoModule } from './modules/banco/banco.module';
import { CommonModule } from './modules/common/common.module';
import { IdentidadModule } from './modules/identidad/identidad.module';
import { PlanificacionModule } from './modules/planificacion/planificacion.module';
import { RegistroModule } from './modules/registro/registro.module';
import { SeguimientoModule } from './modules/seguimiento/seguimiento.module';

@Module({
  imports: [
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
