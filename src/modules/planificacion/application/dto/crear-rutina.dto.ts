import { Allow, IsInt } from 'class-validator';
import { ERROR_ALUMNO_REQUERIDO } from '../../../common/domain/mensajes-error';

export class CrearRutinaDto {
  @IsInt({ message: ERROR_ALUMNO_REQUERIDO })
  alumno_id: number;

  // Los tres campos siguientes los valida Rutina, con los mensajes del contrato.
  // @Allow evita que el whitelist del ValidationPipe los descarte.
  @Allow()
  nombre: unknown;

  @Allow()
  descripcion?: unknown;

  @Allow()
  duracion_semanas: unknown;
}
