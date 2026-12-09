import { IsDateString, IsOptional } from 'class-validator';

export class PublicarRutinaDto {
  @IsOptional()
  @IsDateString({ strict: true })
  fecha_inicio?: string;
}
