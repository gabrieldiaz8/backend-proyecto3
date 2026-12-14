import { IsString, Matches } from 'class-validator';

export class AbrirRegistroQueryDto {
  @Matches(/^[0-9]+$/)
  dia_id: string;

  @IsString()
  fecha: string;
}
