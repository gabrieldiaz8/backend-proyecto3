import { Body, Controller, Post } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import {
  CrearRutinaSalida,
  CrearRutinaUseCase,
} from '../application/crear-rutina.use-case';
import { CrearRutinaDto } from '../application/dto/crear-rutina.dto';

@Controller('rutinas')
@Roles('ENTRENADOR')
export class RutinaController {
  constructor(private readonly crearRutinaUseCase: CrearRutinaUseCase) {}

  @Post()
  crear(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Body() dto: CrearRutinaDto,
  ): Promise<CrearRutinaSalida> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.crearRutinaUseCase.ejecutar({
      entrenadorId,
      alumnoId: dto.alumno_id,
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      duracionSemanas: dto.duracion_semanas,
    });
  }
}
