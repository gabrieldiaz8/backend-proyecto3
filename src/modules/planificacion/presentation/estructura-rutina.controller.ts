import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import {
  AgregarDiaSalida,
  AgregarDiaUseCase,
} from '../application/agregar-dia.use-case';
import {
  AgregarEjercicioSalida,
  AgregarEjercicioUseCase,
} from '../application/agregar-ejercicio.use-case';
import { AgregarDiaDto } from '../application/dto/agregar-dia.dto';
import { AgregarEjercicioDto } from '../application/dto/agregar-ejercicio.dto';
import { ModificarDiaDto } from '../application/dto/modificar-dia.dto';
import { ModificarEjercicioDto } from '../application/dto/modificar-ejercicio.dto';
import { ModificarDiaUseCase } from '../application/modificar-dia.use-case';
import { ModificarEjercicioUseCase } from '../application/modificar-ejercicio.use-case';
import { QuitarDiaUseCase } from '../application/quitar-dia.use-case';
import { QuitarEjercicioUseCase } from '../application/quitar-ejercicio.use-case';
import { idDeRuta } from './id-de-ruta';

const entrenadorDe = (usuario: UsuarioAutenticado): number => {
  if (usuario.entrenadorId === undefined) {
    throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
  }
  return usuario.entrenadorId;
};

// Días de entrenamiento y ejercicios de una rutina (US-06). El entrenador sale
// del token y el alumno, de la rutina.
@Controller('rutinas/:id')
@Roles('ENTRENADOR')
export class EstructuraRutinaController {
  constructor(
    private readonly agregarDiaUseCase: AgregarDiaUseCase,
    private readonly modificarDiaUseCase: ModificarDiaUseCase,
    private readonly quitarDiaUseCase: QuitarDiaUseCase,
    private readonly agregarEjercicioUseCase: AgregarEjercicioUseCase,
    private readonly modificarEjercicioUseCase: ModificarEjercicioUseCase,
    private readonly quitarEjercicioUseCase: QuitarEjercicioUseCase,
  ) {}

  @Post('dias')
  agregarDia(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body() dto: AgregarDiaDto,
  ): Promise<AgregarDiaSalida> {
    return this.agregarDiaUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      nombre: dto.nombre,
    });
  }

  @Patch('dias/:dia_id')
  @HttpCode(HttpStatus.OK)
  async modificarDia(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('dia_id') diaId: string,
    @Body() dto: ModificarDiaDto,
  ): Promise<void> {
    await this.modificarDiaUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      diaId: idDeRuta(diaId),
      nombre: dto.nombre,
      orden: dto.orden,
    });
  }

  @Delete('dias/:dia_id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitarDia(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('dia_id') diaId: string,
  ): Promise<void> {
    await this.quitarDiaUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      diaId: idDeRuta(diaId),
    });
  }

  @Post('dias/:dia_id/ejercicios')
  agregarEjercicio(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('dia_id') diaId: string,
    @Body() dto: AgregarEjercicioDto,
  ): Promise<AgregarEjercicioSalida> {
    return this.agregarEjercicioUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      diaId: idDeRuta(diaId),
      ejercicioBancoId: dto.ejercicio_id,
      orden: dto.orden,
      descansoSegundos: dto.descanso_segundos,
      indicaciones: dto.indicaciones,
    });
  }

  @Patch('ejercicios/:ejercicio_rutina_id')
  @HttpCode(HttpStatus.OK)
  async modificarEjercicio(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('ejercicio_rutina_id') ejercicioId: string,
    @Body() dto: ModificarEjercicioDto,
  ): Promise<void> {
    await this.modificarEjercicioUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      ejercicioId: idDeRuta(ejercicioId),
      orden: dto.orden,
      descansoSegundos: dto.descanso_segundos,
      indicaciones: dto.indicaciones,
    });
  }

  @Delete('ejercicios/:ejercicio_rutina_id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitarEjercicio(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('ejercicio_rutina_id') ejercicioId: string,
  ): Promise<void> {
    await this.quitarEjercicioUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      ejercicioId: idDeRuta(ejercicioId),
    });
  }
}
