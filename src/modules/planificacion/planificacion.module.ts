import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from '../common/common.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { CrearRutinaUseCase } from './application/crear-rutina.use-case';
import { ListarRutinasAlumnoUseCase } from './application/listar-rutinas-alumno.use-case';
import { ProponerFechaInicioUseCase } from './application/proponer-fecha-inicio.use-case';
import { PublicarRutinaUseCase } from './application/publicar-rutina.use-case';
import { AlumnoEntrenadorPort } from './domain/alumno-entrenador.port';
import { RutinaRepository } from './domain/rutina.repository';
import { VigenciaService } from './domain/vigencia.service';
import { IdentidadAlumnoEntrenadorAdapter } from './infrastructure/adapters/identidad-alumno-entrenador.adapter';
import { DiaEntrenamiento } from './infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from './infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from './infrastructure/entities/rutina.entity';
import { TypeOrmRutinaRepository } from './infrastructure/repositories/typeorm-rutina.repository';
import { AlumnosRutinasController } from './presentation/alumnos-rutinas.controller';
import { PropuestaFechaInicioController } from './presentation/propuesta-fecha-inicio.controller';
import { RutinaController } from './presentation/rutina.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Rutina, DiaEntrenamiento, EjercicioRutina]),
    CommonModule,
    IdentidadModule,
  ],
  controllers: [
    RutinaController,
    AlumnosRutinasController,
    PropuestaFechaInicioController,
  ],
  providers: [
    CrearRutinaUseCase,
    ListarRutinasAlumnoUseCase,
    ProponerFechaInicioUseCase,
    PublicarRutinaUseCase,
    VigenciaService,
    { provide: RutinaRepository, useClass: TypeOrmRutinaRepository },
    {
      provide: AlumnoEntrenadorPort,
      useClass: IdentidadAlumnoEntrenadorAdapter,
    },
  ],
})
export class PlanificacionModule {}
