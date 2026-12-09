import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { ProponerFechaInicioUseCase } from '../application/proponer-fecha-inicio.use-case';

@Controller('alumnos')
@Roles('ENTRENADOR')
export class PropuestaFechaInicioController {
  constructor(
    private readonly proponerFechaInicioUseCase: ProponerFechaInicioUseCase,
  ) {}

  @Get(':alumno_id/rutinas/fecha-inicio-propuesta')
  proponer(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('alumno_id', ParseIntPipe) alumnoId: number,
  ): Promise<{ fecha_inicio: string }> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.proponerFechaInicioUseCase.ejecutar({
      entrenadorId,
      alumnoId,
    });
  }
}
