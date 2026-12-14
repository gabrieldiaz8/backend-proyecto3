import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../../common/domain/mensajes-error';
import { Roles } from '../../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import {
  AgregarDiaSalida,
  AgregarDiaUseCase,
} from '../../application/use-cases/agregar-dia.use-case';
import {
  AgregarEjercicioSalida,
  AgregarEjercicioUseCase,
} from '../../application/use-cases/agregar-ejercicio.use-case';
import { ConfigurarRirUseCase } from '../../application/use-cases/configurar-rir.use-case';
import { ConfigurarSeriesUseCase } from '../../application/use-cases/configurar-series.use-case';
import { CopiarSemanaUseCase } from '../../application/use-cases/copiar-semana.use-case';
import { AgregarDiaDto } from '../../application/dto/agregar-dia.dto';
import { AgregarEjercicioDto } from '../../application/dto/agregar-ejercicio.dto';
import { ConfigurarRirDto } from '../../application/dto/configurar-rir.dto';
import { ConfigurarSeriesDto } from '../../application/dto/configurar-series.dto';
import { ModificarDiaDto } from '../../application/dto/modificar-dia.dto';
import { ModificarEjercicioDto } from '../../application/dto/modificar-ejercicio.dto';
import { ModificarDiaUseCase } from '../../application/use-cases/modificar-dia.use-case';
import { ModificarEjercicioUseCase } from '../../application/use-cases/modificar-ejercicio.use-case';
import { QuitarDiaUseCase } from '../../application/use-cases/quitar-dia.use-case';
import { QuitarEjercicioUseCase } from '../../application/use-cases/quitar-ejercicio.use-case';
import { idDeRuta } from '../id-de-ruta';

const entrenadorDe = (usuario: UsuarioAutenticado): number => {
  if (usuario.entrenadorId === undefined) {
    throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
  }
  return usuario.entrenadorId;
};

// La semana no es un id: si no es un número, la valida el dominio y responde
// 422 "La semana no es válida.", no 404.
const semanaDeRuta = (valor: string): unknown =>
  /^\d+$/.test(valor) ? Number(valor) : valor;

// Días de entrenamiento y ejercicios de una rutina (US-06), y sus series y RIR
// por semana (US-07), con la copia de una semana a la siguiente (US-08). El
// entrenador sale del token y el alumno, de la rutina.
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
    private readonly configurarSeriesUseCase: ConfigurarSeriesUseCase,
    private readonly configurarRirUseCase: ConfigurarRirUseCase,
    private readonly copiarSemanaUseCase: CopiarSemanaUseCase,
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

  // Reemplaza las series del ejercicio en esa semana. Responde 200 sin cuerpo.
  @Put('ejercicios/:ejercicio_rutina_id/semanas/:semana')
  @HttpCode(HttpStatus.OK)
  async configurarSeries(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('ejercicio_rutina_id') ejercicioId: string,
    @Param('semana') semana: string,
    @Body() dto: ConfigurarSeriesDto,
  ): Promise<void> {
    await this.configurarSeriesUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      ejercicioId: idDeRuta(ejercicioId),
      semana: semanaDeRuta(semana),
      series: dto.series,
    });
  }

  // Fija el RIR de la semana para toda la rutina; null lo borra. Responde 200
  // sin cuerpo.
  @Put('semanas/:semana/rir')
  @HttpCode(HttpStatus.OK)
  async configurarRir(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('semana') semana: string,
    @Body() dto: ConfigurarRirDto,
  ): Promise<void> {
    await this.configurarRirUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      semana: semanaDeRuta(semana),
      rir: dto.rir,
    });
  }

  // Copia series y RIR de la semana a la siguiente y reemplaza lo que tuviera.
  // No tiene cuerpo y responde 200 sin cuerpo.
  @Post('semanas/:semana/copiar-a-siguiente')
  @HttpCode(HttpStatus.OK)
  async copiarSemana(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('semana') semana: string,
  ): Promise<void> {
    await this.copiarSemanaUseCase.ejecutar({
      entrenadorId: entrenadorDe(usuario),
      rutinaId: idDeRuta(id),
      semana: semanaDeRuta(semana),
    });
  }
}
