import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { ListarRegistrosService } from '../application/listar-registros.service';
import { ObtenerDetalleRegistroService } from '../application/obtener-detalle-registro.service';
import type { RegistroDetalleResponseDto } from './dto/registro-detalle-response.dto';
import type { RegistroListadoResponseDto } from './dto/registro-listado-response.dto';

function leerAlumnoId(consulta: Record<string, unknown>): number | undefined {
  // El parser simple de Express conserva las claves con corchetes como texto.
  if (Object.keys(consulta).some((clave) => clave.startsWith('alumno_id['))) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const valor = consulta.alumno_id;
  if (valor === undefined) {
    return undefined;
  }

  return leerIdPositivo(valor);
}

function leerIdPositivo(valor: unknown): number {
  if (typeof valor !== 'string' || valor.length === 0 || /[^0-9]/.test(valor)) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  return id;
}

@Controller('registros')
@Roles('ENTRENADOR', 'ALUMNO')
export class RegistrosController {
  constructor(
    @Inject(ListarRegistrosService)
    private readonly listarRegistros: Pick<ListarRegistrosService, 'listar'>,
    @Inject(ObtenerDetalleRegistroService)
    private readonly consultarDetalle: Pick<
      ObtenerDetalleRegistroService,
      'obtener'
    >,
  ) {}

  @Get()
  async listar(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Query() consulta: Record<string, unknown>,
  ): Promise<RegistroListadoResponseDto[]> {
    const registros =
      usuario.rol === 'ALUMNO'
        ? await this.listarRegistros.listar(usuario)
        : await this.listarRegistros.listar(usuario, leerAlumnoId(consulta));

    return registros.map(({ id, fecha, diaNombre, rutinaNombre }) => ({
      id,
      fecha,
      dia_nombre: diaNombre,
      rutina_nombre: rutinaNombre,
    }));
  }

  @Get(':id')
  async obtenerDetalle(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
    @Param('id') id: string,
  ): Promise<RegistroDetalleResponseDto> {
    const registro = await this.consultarDetalle.obtener(
      usuario,
      leerIdPositivo(id),
    );

    return {
      id: registro.id,
      fecha: registro.fecha,
      dia: { id: registro.dia.id, nombre: registro.dia.nombre },
      rutina_nombre: registro.rutinaNombre,
      observacion_general: registro.observacionGeneral,
      ejercicios: registro.ejercicios.map(
        ({ ejercicioRutinaId, ejercicio, observacion, plan, series }) => ({
          ejercicio_rutina_id: ejercicioRutinaId,
          ejercicio: { id: ejercicio.id, nombre: ejercicio.nombre },
          observacion,
          plan:
            plan === null
              ? null
              : {
                  semana: plan.semana,
                  rir: plan.rir,
                  series: plan.series.map(({ numero, repeticiones }) => ({
                    numero,
                    repeticiones,
                  })),
                },
          series: series.map(({ numero, peso, repeticiones }) => ({
            numero,
            peso,
            repeticiones,
          })),
        }),
      ),
    };
  }
}
