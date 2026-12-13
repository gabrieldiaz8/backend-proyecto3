import { DomainError } from '../../../common/domain/domain.error';

export const MENSAJE_FECHA_INICIO_ANTERIOR_A_HOY =
  'La fecha de inicio no puede ser anterior a hoy.';
export const MENSAJE_SUPERPONE_CON_VIGENTE =
  'La fecha de inicio se superpone con la rutina vigente.';
export const MENSAJE_YA_TIENE_FUTURA = 'El alumno ya tiene una rutina futura.';
export const MENSAJE_DURACION_SUPERPONE_CON_FUTURA =
  'No se puede cambiar la duración: la rutina vigente se superpondría con la rutina futura. Cambiá primero la fecha de la rutina futura.';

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

export class DuracionSuperponeConFuturaError extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_DURACION_SUPERPONE_CON_FUTURA);
    this.name = 'DuracionSuperponeConFuturaError';
  }
}
