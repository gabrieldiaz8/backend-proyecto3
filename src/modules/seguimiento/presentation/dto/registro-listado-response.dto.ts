export interface RegistroListadoResponseDto {
  id: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  dia_nombre: string | null;
  rutina_nombre: string | null;
}
