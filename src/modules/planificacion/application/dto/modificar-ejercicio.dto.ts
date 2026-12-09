import { Allow } from 'class-validator';

// Sin ejercicio_id: el ejercicio del banco no se cambia. Un campo ausente no
// cambia y null borra el descanso o las indicaciones.
export class ModificarEjercicioDto {
  @Allow()
  orden?: unknown;

  @Allow()
  descanso_segundos?: unknown;

  @Allow()
  indicaciones?: unknown;
}
