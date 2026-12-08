import { DomainError } from '../../../common/domain/domain.error';

export const MENSAJE_FECHA_INICIO_ANTERIOR_A_HOY =
  'La fecha de inicio no puede ser anterior a hoy.';
export const MENSAJE_SUPERPONE_CON_VIGENTE =
  'La fecha de inicio se superpone con la rutina vigente.';
export const MENSAJE_YA_TIENE_FUTURA =
  'El alumno ya tiene una rutina futura.';

export class FechaInicioAnteriorAHoyError extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_FECHA_INICIO_ANTERIOR_A_HOY);
    this.name = 'FechaInicioAnteriorAHoyError';
  }
}

export class SuperposicionConVigenteError extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_SUPERPONE_CON_VIGENTE);
    this.name = 'SuperposicionConVigenteError';
  }
}

export class YaTieneFuturaError extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_YA_TIENE_FUTURA);
    this.name = 'YaTieneFuturaError';
  }
}
