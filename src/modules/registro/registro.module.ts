import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RegistroEntrenamientoRepository } from './domain/registro-entrenamiento.repository';
import { RegistroEjercicioEntity } from './infrastructure/entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from './infrastructure/entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from './infrastructure/entities/serie-realizada.entity';
import { TypeOrmRegistroEntrenamientoRepository } from './infrastructure/repositories/typeorm-registro-entrenamiento.repository';
import { RegistroLecturaService } from './infrastructure/services/registro-lectura.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RegistroEntrenamientoEntity,
      RegistroEjercicioEntity,
      SerieRealizadaEntity,
    ]),
  ],
  providers: [
    RegistroLecturaService,
    {
      provide: RegistroEntrenamientoRepository,
      useClass: TypeOrmRegistroEntrenamientoRepository,
    },
  ],
  exports: [RegistroLecturaService],
})
export class RegistroModule {}
