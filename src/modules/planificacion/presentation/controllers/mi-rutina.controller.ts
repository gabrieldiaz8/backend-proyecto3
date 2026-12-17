import { Controller, Get } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_PERMISO_ROL } from '../../../common/domain/mensajes-error';
import { Roles } from '../../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { ConsultarMiRutinaUseCase } from '../../application/use-cases/consultar-mi-rutina.use-case';
import type { MiRutinaResponseDto } from '../dto/mi-rutina-response.dto';

@Controller('mi-rutina')
@Roles('ALUMNO')
export class MiRutinaController {
  constructor(private readonly consultarMiRutina: ConsultarMiRutinaUseCase) {}

  @Get()
  async consultar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
  ): Promise<MiRutinaResponseDto> {
    if (usuario.alumnoId === undefined) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    const { rutina } = await this.consultarMiRutina.ejecutar(usuario.alumnoId);
    if (!rutina) return { rutina: null };

    return {
      rutina: {
        id: rutina.id,
        nombre: rutina.nombre,
        descripcion: rutina.descripcion,
        fecha_inicio: rutina.fechaInicio,
        fecha_fin: rutina.fechaFin,
        duracion_semanas: rutina.duracionSemanas,
        semana_actual: rutina.semanaActual,
        rir: rutina.rir,
        dias: rutina.dias.map(({ id, nombre, orden, ejercicios }) => ({
          id,
          nombre,
          orden,
          ejercicios: ejercicios.map((item) => ({
            ejercicio_rutina_id: item.ejercicioRutinaId,
            ejercicio: {
              id: item.ejercicio.id,
              nombre: item.ejercicio.nombre,
              grupo_muscular: item.ejercicio.grupoMuscular,
            },
            orden: item.orden,
            descanso_segundos: item.descansoSegundos,
            indicaciones: item.indicaciones,
            series: item.series,
          })),
        })),
      },
    };
  }
}
