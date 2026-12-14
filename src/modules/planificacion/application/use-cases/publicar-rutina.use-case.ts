import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { SituacionRutina } from '../../domain/rutina';
import { VigenciaService } from '../../domain/vigencia.service';

export interface PublicarRutinaEntrada {
  entrenadorId: number;
  rutinaId: number;
  fechaInicio?: string;
}

export interface PublicarRutinaSalida {
  id: number;
  situacion: SituacionRutina;
  fecha_inicio: string;
  fecha_fin: string;
}

@Injectable()
export class PublicarRutinaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly vigenciaService: VigenciaService,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: PublicarRutinaEntrada,
  ): Promise<PublicarRutinaSalida> {
    if (!Number.isInteger(entrada.rutinaId)) {
      throw new DomainError('NO_ENCONTRADO', 'La rutina no existe.');
    }

    const borrador = await this.rutinaRepository.buscarPorId(entrada.rutinaId);
    if (!borrador) {
      throw new DomainError('NO_ENCONTRADO', 'La rutina no existe.');
    }

    const pertenece = await this.alumnoEntrenador.perteneceAlEntrenador(
      borrador.alumnoId,
      entrada.entrenadorId,
    );
    if (!pertenece) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const hoy = this.reloj.hoy();
    const rutinas = await this.rutinaRepository.buscarPublicadasPorAlumno(
      borrador.alumnoId,
    );
    const publicada = this.vigenciaService.publicar(
      borrador,
      rutinas,
      entrada.fechaInicio,
      hoy,
    );
    const guardada = await this.rutinaRepository.guardar(publicada);
    const fechaInicio = guardada.fechaInicio;
    const fechaFin = guardada.fechaFin();

    if (fechaInicio === null || fechaFin === null) {
      throw new Error('La rutina publicada quedó sin fechas.');
    }

    return {
      id: guardada.id,
      situacion: guardada.situacion(hoy),
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
    };
  }
}
