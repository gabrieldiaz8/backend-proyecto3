import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface QuitarDiaEntrada {
  entrenadorId: number;
  rutinaId: number;
  diaId: number;
}

// Borrado lógico (RN-09): el día y sus ejercicios quedan marcados como eliminados.
@Injectable()
export class QuitarDiaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: QuitarDiaEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.quitarDia(entrada.diaId, this.reloj.hoy());

    await this.rutinaRepository.guardar(rutina);
  }
}
