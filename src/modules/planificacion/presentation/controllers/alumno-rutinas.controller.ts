import { Controller, Get, Param } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
} from '../../../common/domain/mensajes-error';
import { leerIdPersistente } from '../../../common/http/leer-id-persistente';
import { Roles } from '../../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { RutinaResumenDto } from '../../application/dto/rutina-resumen.dto';
import { ListarRutinasAlumnoUseCase } from '../../application/use-cases/listar-rutinas-alumno.use-case';
import { ProponerFechaInicioUseCase } from '../../application/use-cases/proponer-fecha-inicio.use-case';

@Controller('alumnos')
@Roles('ENTRENADOR')
export class AlumnoRutinasController {
  constructor(
    private readonly listarRutinasAlumnoUseCase: ListarRutinasAlumnoUseCase,
    private readonly proponerFechaInicioUseCase: ProponerFechaInicioUseCase,
  ) {}

  @Get(':alumno_id/rutinas')
  listar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('alumno_id') alumnoId: string,
  ): Promise<RutinaResumenDto[]> {
    return this.listarRutinasAlumnoUseCase.ejecutar(
      this.entrada(usuario, alumnoId),
    );
  }

  @Get(':alumno_id/rutinas/fecha-inicio-propuesta')
  proponer(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('alumno_id') alumnoId: string,
  ): Promise<{ fecha_inicio: string }> {
    return this.proponerFechaInicioUseCase.ejecutar(
      this.entrada(usuario, alumnoId),
    );
  }

  private entrada(usuario: UsuarioAutenticado, alumnoId: string) {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    const id = leerIdPersistente(alumnoId);
    if (id === null) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    return { entrenadorId, alumnoId: id };
  }
}
