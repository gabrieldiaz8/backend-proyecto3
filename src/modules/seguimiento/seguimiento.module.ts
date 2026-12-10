import { Module } from '@nestjs/common';
import { BancoModule } from '../banco/banco.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { RegistroModule } from '../registro/registro.module';
import { ConsultarProgresionService } from './application/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from './application/listar-ejercicios-con-peso.service';
import { EJERCICIOS_BANCO_PORT } from './application/ports/ejercicios-banco.port';
import { PESOS_REGISTRADOS_PORT } from './application/ports/pesos-registrados.port';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from './application/ports/relacion-entrenador-alumno.port';
import { ValidarAccesoAlumnoService } from './application/validar-acceso-alumno.service';
import { BancoEjerciciosAdapter } from './infrastructure/adapters/banco-ejercicios.adapter';
import { IdentidadPertenenciaAdapter } from './infrastructure/adapters/identidad-pertenencia.adapter';
import { RegistroPesosAdapter } from './infrastructure/adapters/registro-pesos.adapter';
import { ProgresionController } from './presentation/progresion.controller';

@Module({
  imports: [IdentidadModule, BancoModule, RegistroModule],
  controllers: [ProgresionController],
  providers: [
    ValidarAccesoAlumnoService,
    ListarEjerciciosConPesoService,
    ConsultarProgresionService,
    {
      provide: RELACION_ENTRENADOR_ALUMNO_PORT,
      useClass: IdentidadPertenenciaAdapter,
    },
    { provide: EJERCICIOS_BANCO_PORT, useClass: BancoEjerciciosAdapter },
    { provide: PESOS_REGISTRADOS_PORT, useClass: RegistroPesosAdapter },
  ],
})
export class SeguimientoModule {}
