import { Module } from '@nestjs/common';
import { BancoModule } from '../banco/banco.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { PlanificacionModule } from '../planificacion/planificacion.module';
import { RegistroModule } from '../registro/registro.module';
import { ConsultarProgresionService } from './application/services/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from './application/services/listar-ejercicios-con-peso.service';
import { ListarRegistrosService } from './application/services/listar-registros.service';
import { ObtenerDetalleRegistroService } from './application/services/obtener-detalle-registro.service';
import { EJERCICIOS_BANCO_PORT } from './application/ports/ejercicios-banco.port';
import { NOMBRES_PLANIFICACION_PORT } from './application/ports/nombres-planificacion.port';
import { PESOS_REGISTRADOS_PORT } from './application/ports/pesos-registrados.port';
import { REGISTROS_LECTURA_PORT } from './application/ports/registros-lectura.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from './application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from './application/services/validar-acceso-alumno.service';
import { BancoEjerciciosAdapter } from './infrastructure/adapters/banco-ejercicios.adapter';
import { IdentidadPertenenciaAdapter } from './infrastructure/adapters/identidad-pertenencia.adapter';
import { NombresPlanificacionAdapter } from './infrastructure/adapters/nombres-planificacion.adapter';
import { RegistroLecturaAdapter } from './infrastructure/adapters/registro-lectura.adapter';
import { RegistroPesosAdapter } from './infrastructure/adapters/registro-pesos.adapter';
import { ProgresionController } from './presentation/controllers/progresion.controller';
import { RegistrosController } from './presentation/controllers/registros.controller';

@Module({
  imports: [IdentidadModule, BancoModule, RegistroModule, PlanificacionModule],
  controllers: [ProgresionController, RegistrosController],
  providers: [
    ValidarAccesoAlumnoService,
    ListarEjerciciosConPesoService,
    ConsultarProgresionService,
    ListarRegistrosService,
    ObtenerDetalleRegistroService,
    {
      provide: RELACION_ENTRENADOR_ALUMNO_PORT,
      useClass: IdentidadPertenenciaAdapter,
    },
    { provide: EJERCICIOS_BANCO_PORT, useClass: BancoEjerciciosAdapter },
    { provide: PESOS_REGISTRADOS_PORT, useClass: RegistroPesosAdapter },
    {
      provide: NOMBRES_PLANIFICACION_PORT,
      useClass: NombresPlanificacionAdapter,
    },
    { provide: REGISTROS_LECTURA_PORT, useClass: RegistroLecturaAdapter },
  ],
})
export class SeguimientoModule {}
