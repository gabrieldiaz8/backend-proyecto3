export interface RegistroDetalleResponseDto {
  id: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  dia: {
    id: number;
    nombre: string | null;
  };
  rutina_nombre: string | null;
  observacion_general: string | null;
  ejercicios: {
    ejercicio_rutina_id: number;
    ejercicio: {
      id: number;
      nombre: string | null;
    };
    observacion: string | null;
    plan: {
      semana: number;
      rir: number | null;
      series: {
        numero: number;
        repeticiones: number;
      }[];
    } | null;
    series: {
      numero: number;
      peso: number | null;
      repeticiones: number | null;
    }[];
  }[];
}
