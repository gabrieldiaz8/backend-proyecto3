import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Param,
  Post,
} from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../../common/domain/mensajes-error';
import { Roles } from '../../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import {
  CrearRutinaSalida,
  CrearRutinaUseCase,
} from '../../application/use-cases/crear-rutina.use-case';
import { CrearRutinaDto } from '../../application/dto/crear-rutina.dto';
import { EliminarBorradorRutinaUseCase } from '../../application/use-cases/eliminar-borrador-rutina.use-case';
import { ModificarRutinaResponseDto } from '../../application/dto/modificar-rutina-response.dto';
import { RutinaCompletaDto } from '../../application/dto/rutina-completa.dto';
import { ObtenerRutinaUseCase } from '../../application/use-cases/obtener-rutina.use-case';
import { ModificarRutinaDto } from '../../application/dto/modificar-rutina.dto';
import { ModificarRutinaUseCase } from '../../application/use-cases/modificar-rutina.use-case';
import { PublicarRutinaDto } from '../../application/dto/publicar-rutina.dto';
import {
  PublicarRutinaSalida,
  PublicarRutinaUseCase,
} from '../../application/use-cases/publicar-rutina.use-case';
import { idDeRuta } from '../id-de-ruta';

@Controller('rutinas')
@Roles('ENTRENADOR')
export class RutinaController {
  constructor(
    private readonly crearRutinaUseCase: CrearRutinaUseCase,
    private readonly modificarRutinaUseCase: ModificarRutinaUseCase,
    private readonly publicarRutinaUseCase: PublicarRutinaUseCase,
    private readonly obtenerRutinaUseCase: ObtenerRutinaUseCase,
    private readonly eliminarBorradorRutinaUseCase: EliminarBorradorRutinaUseCase,
  ) {}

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

  // Rutina completa (US-06, CU-06): ejemplo 5.6 de ddd-cu-api-v6.md.
  @Get(':id')
  obtener(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
  ): Promise<RutinaCompletaDto> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.obtenerRutinaUseCase.ejecutar({
      entrenadorId,
      rutinaId: idDeRuta(id),
    });
  }

  @Patch(':id')
  async modificar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body() dto: ModificarRutinaDto,
  ): Promise<ModificarRutinaResponseDto> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    const rutinaId = idDeRuta(id);
    const rutinaFutura = await this.modificarRutinaUseCase.ejecutar({
      entrenadorId,
      rutinaId,
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      duracionSemanas: dto.duracion_semanas,
      fechaInicio: dto.fecha_inicio,
    });

    const rutina = await this.obtenerRutinaUseCase.ejecutar({
      entrenadorId,
      rutinaId,
    });

    if (rutinaFutura === null) {
      return rutina;
    }

    return {
      ...rutina,
      rutina_futura: {
        id: rutinaFutura.id,
        fecha_inicio: rutinaFutura.fechaInicio,
        fecha_fin: rutinaFutura.fechaFin,
      },
    };
  }

  @Post(':id/publicar')
  @HttpCode(HttpStatus.OK)
  publicar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body() dto: PublicarRutinaDto = new PublicarRutinaDto(),
  ): Promise<PublicarRutinaSalida> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    return this.publicarRutinaUseCase.ejecutar({
      entrenadorId,
      rutinaId: idDeRuta(id),
      fechaInicio: dto.fecha_inicio,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async eliminar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
  ): Promise<void> {
    const entrenadorId = usuario.entrenadorId;
    if (entrenadorId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    await this.eliminarBorradorRutinaUseCase.ejecutar({
      entrenadorId,
      rutinaId: idDeRuta(id),
    });
  }
}
