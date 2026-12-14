import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { EjercicioBancoPort } from '../../domain/ejercicio-banco.port';
import { EjercicioBancoNoEncontrado } from '../../domain/errors/estructura.errors';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface AgregarEjercicioEntrada {
  entrenadorId: number;
  rutinaId: number;
  diaId: number;
  ejercicioBancoId: unknown;
  orden?: unknown;
  descansoSegundos?: unknown;
  indicaciones?: unknown;
}

export interface AgregarEjercicioSalida {
  ejercicio_rutina_id: number;
}

@Injectable()
export class AgregarEjercicioUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly ejercicioBanco: EjercicioBancoPort,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    entrada: AgregarEjercicioEntrada,
  ): Promise<AgregarEjercicioSalida> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    // Un id que no es un entero positivo no puede estar en el banco.
    const { ejercicioBancoId } = entrada;
    if (
      typeof ejercicioBancoId !== 'number' ||
      !Number.isInteger(ejercicioBancoId) ||
      ejercicioBancoId < 1 ||
      !(await this.ejercicioBanco.existe(ejercicioBancoId))
    ) {
      throw new EjercicioBancoNoEncontrado();
    }

    rutina.agregarEjercicio(
      entrada.diaId,
      {
        ejercicioBancoId,
        orden: entrada.orden,
        descansoSegundos: entrada.descansoSegundos,
        indicaciones: entrada.indicaciones,
      },
      this.reloj.hoy(),
    );

    const guardada = await this.rutinaRepository.guardar(rutina);
    // Un ejercicio del banco no se repite en un día (sin contar los quitados).
    const nuevo = guardada.dias
      .find((dia) => dia.id === entrada.diaId)
      ?.ejercicios.find((e) => e.ejercicioBancoId === ejercicioBancoId);
    if (!nuevo || nuevo.id === null) {
      throw new Error('El ejercicio nuevo quedó sin id.');
    }

    return { ejercicio_rutina_id: nuevo.id };
  }
}
