import { Controller, Get, Inject, Query } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { ConsultarProgresionService } from '../application/consultar-progresion.service';
import { ListarEjerciciosConPesoService } from '../application/listar-ejercicios-con-peso.service';
import type { EjercicioProgresionResponseDto } from './dto/ejercicio-progresion-response.dto';
import type { ProgresionResponseDto } from './dto/progresion-response.dto';

function leerId(
  consulta: Record<string, unknown>,
  clave: 'alumno_id' | 'ejercicio_id',
): number | undefined {
  // Express puede conservar la notación con corchetes en la clave.
  if (
    Object.keys(consulta).some((parametro) => parametro.startsWith(clave + '['))
  ) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const valor = consulta[clave];
  if (valor === undefined) {
    return undefined;
  }

  if (typeof valor !== 'string' || valor.length === 0 || /[^0-9]/.test(valor)) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }
  return id;
}

@Controller('progresion')
@Roles('ENTRENADOR', 'ALUMNO')
export class ProgresionController {
  constructor(
    @Inject(ListarEjerciciosConPesoService)
    private readonly listarEjerciciosConPeso: Pick<
      ListarEjerciciosConPesoService,
      'listar'
    >,
    @Inject(ConsultarProgresionService)
    private readonly consultarProgresion: Pick<
      ConsultarProgresionService,
      'consultar'
    >,
  ) {}

  @Get('ejercicios')
  async listarEjercicios(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Query() consulta: Record<string, unknown>,
  ): Promise<EjercicioProgresionResponseDto[]> {
    const alumnoId =
      usuario.rol === 'ENTRENADOR' ? leerId(consulta, 'alumno_id') : undefined;
    const ejercicios = await this.listarEjerciciosConPeso.listar(
      usuario,
      alumnoId,
    );
    return ejercicios.map(({ ejercicioId, nombre }) => ({
      ejercicio_id: ejercicioId,
      nombre,
    }));
  }

  @Get()
  async consultar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Query() consulta: Record<string, unknown>,
  ): Promise<ProgresionResponseDto> {
    const ejercicioId = leerId(consulta, 'ejercicio_id');
    if (ejercicioId === undefined) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const alumnoId =
      usuario.rol === 'ENTRENADOR' ? leerId(consulta, 'alumno_id') : undefined;
    const { ejercicio, puntos } = await this.consultarProgresion.consultar(
      usuario,
      ejercicioId,
      alumnoId,
    );
    return {
      ejercicio: { id: ejercicio.id, nombre: ejercicio.nombre },
      puntos: puntos.map(({ fecha, pesoMaximo }) => ({
        fecha,
        peso_maximo: pesoMaximo,
      })),
    };
  }
}
