import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface CopiarSemanaEntrada {
  entrenadorId: number;
  rutinaId: number;
  // Semana de origen; el destino es la siguiente.
  semana: unknown;
}

// Copia series y RIR de una semana a la siguiente (CU-09). Reemplaza lo que
// tuviera el destino; un solo guardado.
@Injectable()
export class CopiarSemanaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: CopiarSemanaEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.copiarSemanaASiguiente(entrada.semana, this.reloj.hoy());

    await this.rutinaRepository.guardar(rutina);
  }
}
