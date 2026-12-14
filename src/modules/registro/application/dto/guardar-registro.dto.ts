import type { DatosSerieRealizada } from '../../domain/serie-realizada';

export interface GuardarRegistroDto {
  diaId: number;
  fecha: string;
  observacionGeneral?: string | null;
  ejercicios: readonly {
    ejercicioRutinaId: number;
    observacion?: string | null;
    series: readonly DatosSerieRealizada[];
  }[];
}

export interface RegistroGuardadoDto {
  registroId: number;
  creado: boolean;
  ejerciciosOmitidos: readonly number[];
}
