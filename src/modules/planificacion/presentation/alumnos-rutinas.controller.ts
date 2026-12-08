import { Controller, Get, Param } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { RutinaResumenDto } from '../application/dto/rutina-resumen.dto';
import { ListarRutinasAlumnoUseCase } from '../application/listar-rutinas-alumno.use-case';

@Controller('alumnos')
@Roles('ENTRENADOR')
export class AlumnosRutinasController {
  constructor(
    private readonly listarRutinasAlumnoUseCase: ListarRutinasAlumnoUseCase,
  ) {}

  @Get(':alumno_id/rutinas')
  listar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('alumno_id') alumnoId: string,
  ): Promise<RutinaResumenDto[]> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.listarRutinasAlumnoUseCase.ejecutar({
      entrenadorId,
      alumnoId: Number(alumnoId),
    });
  }
}
