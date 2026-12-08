import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EjercicioBancoQueryService } from './application/ejercicio-banco-query.service';
import { EjercicioBancoRepository } from './domain/ejercicio-banco.repository';
import { EjercicioBanco } from './infrastructure/entities/ejercicio-banco.entity';
import { TypeOrmEjercicioBancoRepository } from './infrastructure/repositories/typeorm-ejercicio-banco.repository';
import { EjerciciosController } from './presentation/ejercicios.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EjercicioBanco])],
  controllers: [EjerciciosController],
  providers: [
    EjercicioBancoQueryService,
    {
      provide: EjercicioBancoRepository,
      useClass: TypeOrmEjercicioBancoRepository,
    },
  ],
  exports: [EjercicioBancoQueryService],
})
export class BancoModule {}
