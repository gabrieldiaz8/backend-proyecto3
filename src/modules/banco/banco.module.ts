import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EjercicioBanco } from './infrastructure/entities/ejercicio-banco.entity';

@Module({
  imports: [TypeOrmModule.forFeature([EjercicioBanco])],
})
export class BancoModule {}
