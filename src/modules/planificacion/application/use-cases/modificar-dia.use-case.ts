import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface ModificarDiaEntrada {
  entrenadorId: number;
  rutinaId: number;
  diaId: number;
  // Un campo ausente (undefined) no cambia.
  nombre?: unknown;
  orden?: unknown;
}

@Injectable()
export class ModificarDiaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: ModificarDiaEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.modificarDia(
      entrada.diaId,
      { nombre: entrada.nombre, orden: entrada.orden },
      this.reloj.hoy(),
    );

    await this.rutinaRepository.guardar(rutina);
  }
}
