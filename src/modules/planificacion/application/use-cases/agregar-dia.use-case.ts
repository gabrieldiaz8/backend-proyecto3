import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface AgregarDiaEntrada {
  entrenadorId: number;
  rutinaId: number;
  nombre: unknown;
}

export interface AgregarDiaSalida {
  dia_id: number;
}

@Injectable()
export class AgregarDiaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: AgregarDiaEntrada): Promise<AgregarDiaSalida> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.agregarDia(entrada.nombre, this.reloj.hoy());
    // El día nuevo va al final: su orden es la cantidad de días activos.
    const orden = rutina.dias.length;

    const guardada = await this.rutinaRepository.guardar(rutina);
    const nuevo = guardada.dias.find((dia) => dia.orden === orden);
    if (!nuevo || nuevo.id === null) {
      throw new Error('El día de entrenamiento nuevo quedó sin id.');
    }

    return { dia_id: nuevo.id };
  }
}
