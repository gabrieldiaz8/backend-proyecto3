import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../common/domain/mensajes-error';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from './ports/relacion-entrenador-alumno.port';
import type { RelacionEntrenadorAlumnoPort } from './ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from './usuario-consultante.type';

function esIdValido(id: number | undefined): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

@Injectable()
export class ValidarAccesoAlumnoService {
  constructor(
    @Inject(RELACION_ENTRENADOR_ALUMNO_PORT)
    private readonly relacion: RelacionEntrenadorAlumnoPort,
  ) {}

  async resolverAlumnoId(
    usuario: UsuarioConsultante,
    alumnoIdSolicitado?: number,
  ): Promise<number> {
    if (usuario.rol === 'ALUMNO') {
      if (!esIdValido(usuario.alumnoId)) {
        throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
      }

      return usuario.alumnoId;
    }

    if (!esIdValido(usuario.entrenadorId)) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    if (!esIdValido(alumnoIdSolicitado)) {
      throw new DomainError(
        'VALIDACION',
        alumnoIdSolicitado === undefined
          ? ERROR_ALUMNO_REQUERIDO
          : ERROR_VALIDACION_POR_DEFECTO,
      );
    }

    const pertenece = await this.relacion.esAlumnoDe(
      alumnoIdSolicitado,
      usuario.entrenadorId,
    );

    if (!pertenece) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    return alumnoIdSolicitado;
  }
}
