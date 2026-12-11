/** Consulta de la semana actual de la rutina vigente. */
export interface MiRutinaResponseDto {
  rutina: {
    id: number;
    nombre: string;
    descripcion: string | null;
    /** Fecha calendario en formato YYYY-MM-DD. */
    fecha_inicio: string;
    /** Fecha calendario en formato YYYY-MM-DD. */
    fecha_fin: string;
    duracion_semanas: number;
    semana_actual: number;
    rir: number | null;
    dias: {
      id: number;
      nombre: string;
      orden: number;
      ejercicios: {
        ejercicio_rutina_id: number;
        ejercicio: {
          id: number;
          nombre: string;
          grupo_muscular: string;
        };
        orden: number;
        descanso_segundos: number | null;
        indicaciones: string | null;
        series: {
          numero: number;
          repeticiones: number;
        }[];
      }[];
    }[];
  } | null;
}
