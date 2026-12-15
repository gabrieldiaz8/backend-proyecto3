import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { VigenciaService } from '../../domain/vigencia.service';

export interface ProponerFechaInicioEntrada {
  entrenadorId: number;
  alumnoId: number;
}

@Injectable()
export class ProponerFechaInicioUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly vigenciaService: VigenciaService,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: ProponerFechaInicioEntrada,
  ): Promise<{ fecha_inicio: string }> {
    const { entrenadorId, alumnoId } = entrada;
    if (!Number.isInteger(alumnoId)) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const pertenece = await this.alumnoEntrenador.perteneceAlEntrenador(
      alumnoId,
      entrenadorId,
    );
    if (!pertenece) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const rutinas =
      await this.rutinaRepository.buscarPublicadasPorAlumno(alumnoId);
    return {
      fecha_inicio: this.vigenciaService.proponerFechaInicio(
        rutinas,
        this.reloj.hoy(),
      ),
    };
  }
}
