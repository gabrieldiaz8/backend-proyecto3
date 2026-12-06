import { Module } from '@nestjs/common';
import { IdentidadModule } from '../identidad/identidad.module';
import { AlumnoEntrenadorPort } from './domain/alumno-entrenador.port';
import { IdentidadAlumnoEntrenadorAdapter } from './infrastructure/adapters/identidad-alumno-entrenador.adapter';

@Module({
  imports: [IdentidadModule],
  providers: [
    {
      provide: AlumnoEntrenadorPort,
      useClass: IdentidadAlumnoEntrenadorAdapter,
    },
  ],
})
export class PlanificacionModule {}
