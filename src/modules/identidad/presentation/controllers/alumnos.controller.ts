import { Controller, Get } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../../common/domain/mensajes-error';
import { AlumnosQueryService } from '../../application/services/alumnos-query.service';
import { AlumnoResponseDto } from '../../application/dto/alumno-response.dto';
import { Roles } from '../decorators/roles.decorator';
import { UsuarioAutenticado } from '../decorators/usuario-autenticado.decorator';

@Controller('alumnos')
@Roles('ENTRENADOR')
export class AlumnosController {
  constructor(private readonly alumnosQueryService: AlumnosQueryService) {}

  @Get()
  listar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
  ): Promise<AlumnoResponseDto[]> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.alumnosQueryService.listar(entrenadorId);
  }
}
