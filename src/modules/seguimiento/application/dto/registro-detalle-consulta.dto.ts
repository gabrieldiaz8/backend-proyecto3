import type {
  PlanCopiadoDto,
  SerieRealizadaDto,
} from '../ports/registros-lectura.port';

export interface RegistroDetalleConsultaDto {
  id: number;
  fecha: string;
  dia: {
    id: number;
    nombre: string | null;
  };
  rutinaNombre: string | null;
  observacionGeneral: string | null;
  ejercicios: {
    ejercicioRutinaId: number;
    ejercicio: {
      id: number;
      nombre: string | null;
    };
    observacion: string | null;
    plan: PlanCopiadoDto | null;
    series: SerieRealizadaDto[];
  }[];
}
