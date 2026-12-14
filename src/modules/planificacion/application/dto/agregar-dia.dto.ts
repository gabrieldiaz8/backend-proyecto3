import { Allow } from 'class-validator';

// El nombre lo valida el dominio, con los mensajes del contrato.
export class AgregarDiaDto {
  @Allow()
  nombre: unknown;
}
