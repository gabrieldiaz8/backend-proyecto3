import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface QuitarEjercicioEntrada {
  entrenadorId: number;
  rutinaId: number;
  ejercicioId: number;
}

// Borrado lógico (RN-09): el ejercicio queda marcado como eliminado.
@Injectable()
export class QuitarEjercicioUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: QuitarEjercicioEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.quitarEjercicio(entrada.ejercicioId, this.reloj.hoy());

    await this.rutinaRepository.guardar(rutina);
  }
}
