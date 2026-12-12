/** Consulta de la semana actual de la rutina vigente. */
export interface MiRutinaDto {
  rutina: {
    id: number;
    nombre: string;
    descripcion: string | null;
    /** Fecha calendario en formato YYYY-MM-DD. */
    fechaInicio: string;
    /** Fecha calendario en formato YYYY-MM-DD. */
    fechaFin: string;
    duracionSemanas: number;
    semanaActual: number;
    rir: number | null;
    dias: {
      id: number;
      nombre: string;
      orden: number;
      ejercicios: {
        ejercicioRutinaId: number;
        ejercicio: {
          id: number;
          nombre: string;
          grupoMuscular: string;
        };
        orden: number;
        descansoSegundos: number | null;
        indicaciones: string | null;
        series: {
          numero: number;
          repeticiones: number;
        }[];
      }[];
    }[];
  } | null;
}
