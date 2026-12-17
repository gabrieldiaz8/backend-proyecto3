import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { RELACION_ENTRENADOR_ALUMNO_PORT } from '../ports/relacion-entrenador-alumno.port';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';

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
      if (!esIdPersistente(usuario.alumnoId)) {
        throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
      }

      return usuario.alumnoId;
    }

    if (!esIdPersistente(usuario.entrenadorId)) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    if (!esIdPersistente(alumnoIdSolicitado)) {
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
