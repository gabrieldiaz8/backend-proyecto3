import { Allow } from 'class-validator';

// Los valida el caso de uso y el dominio, con los mensajes del contrato.
export class AgregarEjercicioDto {
  @Allow()
  ejercicio_id: unknown;

  @Allow()
  orden?: unknown;

  @Allow()
  descanso_segundos?: unknown;

  @Allow()
  indicaciones?: unknown;
}
