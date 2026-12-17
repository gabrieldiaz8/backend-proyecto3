import { Injectable } from '@nestjs/common';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface EliminarBorradorRutinaEntrada {
  entrenadorId: number;
  rutinaId: number;
}

@Injectable()
export class EliminarBorradorRutinaUseCase {
  constructor(
    private readonly rutinaRepository: RutinaRepository,
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
  ) {}

  async ejecutar(entrada: EliminarBorradorRutinaEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.asegurarEliminable();
    await this.rutinaRepository.eliminarBorrador(rutina.id);
  }
}
