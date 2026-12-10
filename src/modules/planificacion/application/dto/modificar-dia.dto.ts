import { Allow } from 'class-validator';

// Los valida el dominio. Un campo ausente no cambia.
export class ModificarDiaDto {
  @Allow()
  nombre?: unknown;

  @Allow()
  orden?: unknown;
}
