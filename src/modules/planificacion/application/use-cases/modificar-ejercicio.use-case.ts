import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface ModificarEjercicioEntrada {
  entrenadorId: number;
  rutinaId: number;
  ejercicioId: number;
  // Un campo ausente (undefined) no cambia; null borra descanso o indicaciones.
  orden?: unknown;
  descansoSegundos?: unknown;
  indicaciones?: unknown;
}

// No cambia el ejercicio del banco ni el día: para eso se quita y se agrega otro.
@Injectable()
export class ModificarEjercicioUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: ModificarEjercicioEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.modificarEjercicio(
      entrada.ejercicioId,
      {
        orden: entrada.orden,
        descansoSegundos: entrada.descansoSegundos,
        indicaciones: entrada.indicaciones,
      },
      this.reloj.hoy(),
    );

    await this.rutinaRepository.guardar(rutina);
  }
}
