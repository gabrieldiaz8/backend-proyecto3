import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BancoModule } from '../banco/banco.module';
import { CommonModule } from '../common/common.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { RegistroModule } from '../registro/registro.module';
import { RegistroLecturaService } from '../registro/infrastructure/services/registro-lectura.service';
import { AgregarDiaUseCase } from './application/agregar-dia.use-case';
import { AgregarEjercicioUseCase } from './application/agregar-ejercicio.use-case';
import { ConfigurarRirUseCase } from './application/configurar-rir.use-case';
import { ConfigurarSeriesUseCase } from './application/configurar-series.use-case';
import { CopiarSemanaUseCase } from './application/copiar-semana.use-case';
import { ConsultarMiRutinaUseCase } from './application/consultar-mi-rutina.use-case';
import { CrearRutinaUseCase } from './application/crear-rutina.use-case';
import { EliminarBorradorRutinaUseCase } from './application/eliminar-borrador-rutina.use-case';
import { ModificarRutinaUseCase } from './application/modificar-rutina.use-case';
import { ModificarDiaUseCase } from './application/modificar-dia.use-case';
import { ModificarEjercicioUseCase } from './application/modificar-ejercicio.use-case';
import { ObtenerRutinaUseCase } from './application/obtener-rutina.use-case';
import { QuitarDiaUseCase } from './application/quitar-dia.use-case';
import { QuitarEjercicioUseCase } from './application/quitar-ejercicio.use-case';
import { ListarRutinasAlumnoUseCase } from './application/listar-rutinas-alumno.use-case';
import { ProponerFechaInicioUseCase } from './application/proponer-fecha-inicio.use-case';
import { PublicarRutinaUseCase } from './application/publicar-rutina.use-case';
import { AlumnoEntrenadorPort } from './domain/alumno-entrenador.port';
import { EjercicioBancoPort } from './domain/ejercicio-banco.port';
import { FechaUltimoRegistroPort } from './domain/fecha-ultimo-registro.port';
import { RutinaRepository } from './domain/rutina.repository';
import { VigenciaService } from './domain/vigencia.service';
import { BancoEjercicioAdapter } from './infrastructure/adapters/banco-ejercicio.adapter';
import { IdentidadAlumnoEntrenadorAdapter } from './infrastructure/adapters/identidad-alumno-entrenador.adapter';
import { DiaEntrenamiento } from './infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from './infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from './infrastructure/entities/rutina.entity';
import { SemanaRutina } from './infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from './infrastructure/entities/serie-planificada.entity';
import { TypeOrmRutinaRepository } from './infrastructure/repositories/typeorm-rutina.repository';
import { NombresDiasService } from './infrastructure/services/nombres-dias.service';
import { AlumnosRutinasController } from './presentation/alumnos-rutinas.controller';
import { EstructuraRutinaController } from './presentation/estructura-rutina.controller';
import { MiRutinaController } from './presentation/mi-rutina.controller';
import { PropuestaFechaInicioController } from './presentation/propuesta-fecha-inicio.controller';
import { RutinaController } from './presentation/rutina.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Rutina,
      DiaEntrenamiento,
      EjercicioRutina,
      SemanaRutina,
      SeriePlanificada,
    ]),
    CommonModule,
    IdentidadModule,
    BancoModule,
    forwardRef(() => RegistroModule),
  ],
  controllers: [
    RutinaController,
    AlumnosRutinasController,
    PropuestaFechaInicioController,
    EstructuraRutinaController,
    MiRutinaController,
  ],
  providers: [
    CrearRutinaUseCase,
    EliminarBorradorRutinaUseCase,
    ModificarRutinaUseCase,
    ConsultarMiRutinaUseCase,
    ListarRutinasAlumnoUseCase,
    ProponerFechaInicioUseCase,
    PublicarRutinaUseCase,
    VigenciaService,
    AgregarDiaUseCase,
    ModificarDiaUseCase,
    QuitarDiaUseCase,
    AgregarEjercicioUseCase,
    ModificarEjercicioUseCase,
    QuitarEjercicioUseCase,
    ObtenerRutinaUseCase,
    ConfigurarSeriesUseCase,
    ConfigurarRirUseCase,
    CopiarSemanaUseCase,
    NombresDiasService,
    { provide: EjercicioBancoPort, useClass: BancoEjercicioAdapter },
    {
      provide: FechaUltimoRegistroPort,
      useExisting: RegistroLecturaService,
    },
    { provide: RutinaRepository, useClass: TypeOrmRutinaRepository },
    {
      provide: AlumnoEntrenadorPort,
      useClass: IdentidadAlumnoEntrenadorAdapter,
    },
  ],
  exports: [NombresDiasService, RutinaRepository],
})
export class PlanificacionModule {}
