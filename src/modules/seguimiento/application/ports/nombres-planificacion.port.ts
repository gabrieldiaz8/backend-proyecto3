export const NOMBRES_PLANIFICACION_PORT = Symbol('NOMBRES_PLANIFICACION_PORT');

export interface DiaRutinaResumenDto {
  diaId: number;
  nombreDia: string;
  nombreRutina: string;
}

export interface NombresPlanificacionPort {
  /**
   * Devuelve los nombres actuales de los días de entrenamiento y sus rutinas.
   * Incluye los días eliminados lógicamente, omite ids inexistentes
   * y devuelve como máximo un resultado por id.
   */
  obtenerNombresDeDias(diaIds: number[]): Promise<DiaRutinaResumenDto[]>;
}
