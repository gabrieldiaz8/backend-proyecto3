import { Allow } from 'class-validator';

export class CrearCuentaDto {
  @Allow()
  email: string;

  @Allow()
  password: string;

  @Allow()
  dni: string;
}
