import type { SituacionRutina } from '../../domain/rutina';

export interface RutinaResumenDto {
  id: number;
  nombre: string;
  situacion: SituacionRutina;
  fecha_inicio: string | null;
  fecha_fin: string | null;
}
