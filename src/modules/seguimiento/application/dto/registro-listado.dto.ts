export interface RegistroListadoDto {
  id: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  diaNombre: string | null;
  rutinaNombre: string | null;
}
