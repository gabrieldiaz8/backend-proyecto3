import { RutinaCompletaDto } from './rutina-completa.dto';

export interface RutinaFuturaResumenDto {
  id: number;
  fecha_inicio: string;
  fecha_fin: string;
}

export interface ModificarRutinaResponseDto extends RutinaCompletaDto {
  rutina_futura?: RutinaFuturaResumenDto;
}
