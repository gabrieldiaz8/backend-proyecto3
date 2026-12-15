import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { RutinaResumenDto } from '../dto/rutina-resumen.dto';

export interface ListarRutinasAlumnoEntrada {
  entrenadorId: number;
  alumnoId: number;
}

@Injectable()
export class ListarRutinasAlumnoUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: ListarRutinasAlumnoEntrada,
  ): Promise<RutinaResumenDto[]> {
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

    const hoy = this.reloj.hoy();
    const rutinas = await this.rutinaRepository.buscarPorAlumno(alumnoId);

    return rutinas.map((rutina) => ({
      id: rutina.id,
      nombre: rutina.nombre.valor,
      situacion: rutina.situacion(hoy),
      fecha_inicio: rutina.fechaInicio,
      fecha_fin: rutina.fechaFin(),
    }));
  }
}
