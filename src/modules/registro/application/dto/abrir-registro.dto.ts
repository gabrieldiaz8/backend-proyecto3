import type { PlanCopiado } from '../../domain/registro-ejercicio';

export interface AbrirRegistroDto {
  diaId: number;
  fecha: string;
}

export interface SerieRealizadaDto {
  numero: number;
  peso: number | null;
  repeticiones: number | null;
}

export interface UltimaCargaDto {
  fecha: string;
  series: readonly SerieRealizadaDto[];
}

export interface RegistroAbiertoDto {
  registroId: number | null;
  dia: { id: number; nombre: string };
  fecha: string;
  observacionGeneral: string | null;
  ejercicios: {
    ejercicioRutinaId: number;
    ejercicio: { id: number; nombre: string };
    plan: PlanCopiado | null;
    ultimaCarga: UltimaCargaDto | null;
    observacion: string | null;
    series: SerieRealizadaDto[];
  }[];
}
