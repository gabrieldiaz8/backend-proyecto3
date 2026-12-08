import { Controller, Get, Inject, Query } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';
import { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import { ListarRegistrosService } from '../application/listar-registros.service';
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

  if (typeof valor !== 'string' || valor.length === 0 || /[^0-9]/.test(valor)) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const alumnoId = Number(valor);
  if (!Number.isSafeInteger(alumnoId) || alumnoId <= 0) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  return alumnoId;
}

@Controller('registros')
@Roles('ENTRENADOR', 'ALUMNO')
export class RegistrosController {
  constructor(
    @Inject(ListarRegistrosService)
    private readonly listarRegistros: Pick<ListarRegistrosService, 'listar'>,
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
}
