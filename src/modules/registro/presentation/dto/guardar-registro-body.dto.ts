import { Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

class SerieRealizadaBodyDto {
  // Registro valida los valores al aplicar la carga de un ejercicio activo.
  @Allow()
  numero: number;

  @Allow()
  peso?: unknown;

  @Allow()
  repeticiones?: unknown;
}

class EjercicioRegistroBodyDto {
  @IsInt()
  @Min(1)
  ejercicio_rutina_id: number;

  @IsOptional()
  @IsString()
  observacion?: string | null;

  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SerieRealizadaBodyDto)
  series: SerieRealizadaBodyDto[];
}

export class GuardarRegistroBodyDto {
  @IsInt()
  @Min(1)
  dia_id: number;

  @IsString()
  fecha: string;

  @IsOptional()
  @IsString()
  observacion_general?: string | null;

  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EjercicioRegistroBodyDto)
  ejercicios: EjercicioRegistroBodyDto[];
}
