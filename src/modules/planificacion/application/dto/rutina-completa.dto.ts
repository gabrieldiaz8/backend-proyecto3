import { SituacionRutina } from '../../domain/rutina';

// Forma del ejemplo 5.6 de ddd-cu-api-v6.md. La usan el front de A y B y C.

export interface SerieCompletaDto {
  numero: number;
  repeticiones: number;
}

export interface SemanaEjercicioDto {
  numero: number;
  series: SerieCompletaDto[];
}

export interface EjercicioCompletoDto {
  ejercicio_rutina_id: number;
  ejercicio: { id: number; nombre: string; grupo_muscular: string };
  orden: number;
  descanso_segundos: number | null;
  indicaciones: string | null;
  semanas: SemanaEjercicioDto[];
}

export interface DiaCompletoDto {
  id: number;
  nombre: string;
  orden: number;
  ejercicios: EjercicioCompletoDto[];
}

export interface SemanaRutinaDto {
  numero: number;
  rir: number | null;
}

export interface RutinaCompletaDto {
  id: number;
  alumno_id: number;
  nombre: string;
  descripcion: string | null;
  situacion: SituacionRutina;
  duracion_semanas: number;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  fecha_inicio_fijada: boolean;
  semanas: SemanaRutinaDto[];
  dias: DiaCompletoDto[];
}
