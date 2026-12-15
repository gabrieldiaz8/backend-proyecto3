import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { EjercicioBancoPort } from '../../domain/ejercicio-banco.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';
import { RutinaCompletaDto } from '../dto/rutina-completa.dto';
import { RutinaCompletaMapper } from '../rutina-completa.mapper';

export interface ObtenerRutinaEntrada {
  entrenadorId: number;
  rutinaId: number;
}

// Consulta (CU-06): no cambia nada. Sirve en cualquier situación de la rutina.
@Injectable()
export class ObtenerRutinaUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly ejercicioBanco: EjercicioBancoPort,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: ObtenerRutinaEntrada): Promise<RutinaCompletaDto> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    // Los datos del banco se piden de una sola vez.
    const ids = [
      ...new Set(
        rutina.dias.flatMap((dia) =>
          dia.ejercicios.map((e) => e.ejercicioBancoId),
        ),
      ),
    ];
    const banco =
      ids.length === 0 ? [] : await this.ejercicioBanco.buscarResumenes(ids);

    return RutinaCompletaMapper.aDto(rutina, this.reloj.hoy(), banco);
  }
}
