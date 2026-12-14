import {
  IsDateString,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class ModificarRutinaDto {
  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsString()
  @MaxLength(100)
  nombre?: string;

  @ValidateIf((_dto, valor) => valor !== undefined && valor !== null)
  @IsString()
  @MaxLength(500)
  descripcion?: string | null;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsInt()
  @Min(1)
  @Max(52)
  duracion_semanas?: number;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsDateString({ strict: true })
  fecha_inicio?: string;
}
