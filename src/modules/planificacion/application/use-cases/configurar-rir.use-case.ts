import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface ConfigurarRirEntrada {
  entrenadorId: number;
  rutinaId: number;
  semana: unknown;
  // Entero o null, que lo borra.
  rir: unknown;
}

// Fija el RIR de la semana para toda la rutina (CU-08, RN-22).
@Injectable()
export class ConfigurarRirUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: ConfigurarRirEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.configurarRir(entrada.semana, entrada.rir, this.reloj.hoy());

    await this.rutinaRepository.guardar(rutina);
  }
}
