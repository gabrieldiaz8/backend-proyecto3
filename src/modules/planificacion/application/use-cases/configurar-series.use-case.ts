import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import { cargarRutinaDelEntrenador } from '../cargar-rutina-del-entrenador';

export interface ConfigurarSeriesEntrada {
  entrenadorId: number;
  rutinaId: number;
  ejercicioId: number;
  semana: unknown;
  // Lista de { repeticiones }; el número de serie sale de la posición.
  series: unknown;
}

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

// De cada serie solo se toman las repeticiones: no hay pesos planificados.
const repeticionesDe = (series: unknown): unknown[] => {
  if (!Array.isArray(series) || !series.every(esObjeto)) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  return series.map((serie) => serie.repeticiones);
};

// Reemplaza las series del ejercicio en esa semana (CU-08).
@Injectable()
export class ConfigurarSeriesUseCase {
  constructor(
    private readonly alumnoEntrenador: AlumnoEntrenadorPort,
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(entrada: ConfigurarSeriesEntrada): Promise<void> {
    const rutina = await cargarRutinaDelEntrenador(
      this.rutinaRepository,
      this.alumnoEntrenador,
      entrada.rutinaId,
      entrada.entrenadorId,
    );

    rutina.configurarSeries(
      entrada.ejercicioId,
      entrada.semana,
      repeticionesDe(entrada.series),
      this.reloj.hoy(),
    );

    await this.rutinaRepository.guardar(rutina);
  }
}
