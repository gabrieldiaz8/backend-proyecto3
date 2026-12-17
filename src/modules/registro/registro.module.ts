import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BancoModule } from '../banco/banco.module';
import { CommonModule } from '../common/common.module';
import { PlanificacionModule } from '../planificacion/planificacion.module';
import { AbrirRegistroUseCase } from './application/use-cases/abrir-registro.use-case';
import { GuardarRegistroUseCase } from './application/use-cases/guardar-registro.use-case';
import { PlanificacionRegistroPort } from './application/ports/planificacion-registro.port';
import { UltimaCargaPort } from './application/ports/ultima-carga.port';
import { RegistroEntrenamientoRepository } from './domain/registro-entrenamiento.repository';
import { PlanificacionRegistroAdapter } from './infrastructure/adapters/planificacion-registro.adapter';
import { UltimaCargaAdapter } from './infrastructure/adapters/ultima-carga.adapter';
import { RegistroEjercicioEntity } from './infrastructure/entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from './infrastructure/entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from './infrastructure/entities/serie-realizada.entity';
import { TypeOrmRegistroEntrenamientoRepository } from './infrastructure/repositories/typeorm-registro-entrenamiento.repository';
import { RegistroLecturaService } from './infrastructure/services/registro-lectura.service';
import { RegistroController } from './presentation/registro.controller';

@Module({
  imports: [
    BancoModule,
    CommonModule,
    forwardRef(() => PlanificacionModule),
    TypeOrmModule.forFeature([
      RegistroEntrenamientoEntity,
      RegistroEjercicioEntity,
      SerieRealizadaEntity,
    ]),
  ],
  controllers: [RegistroController],
  providers: [
    AbrirRegistroUseCase,
    GuardarRegistroUseCase,
    RegistroLecturaService,
    {
      provide: PlanificacionRegistroPort,
      useClass: PlanificacionRegistroAdapter,
    },
    { provide: UltimaCargaPort, useClass: UltimaCargaAdapter },
    {
      provide: RegistroEntrenamientoRepository,
      useClass: TypeOrmRegistroEntrenamientoRepository,
    },
  ],
  exports: [RegistroLecturaService],
})
export class RegistroModule {}
