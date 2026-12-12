import { DomainError } from '../../../common/domain/domain.error';

export const MENSAJE_SEMANA_INVALIDA = 'La semana no es válida.';
export const MENSAJE_REPETICIONES_INVALIDAS =
  'Las repeticiones deben ser un número entero mayor a 0.';
export const MENSAJE_REPETICIONES_DEMASIADO_ALTAS =
  'Las repeticiones no pueden superar las 1000.';
export const MENSAJE_RIR_INVALIDO =
  'El RIR debe ser un número entero mayor o igual a 0.';
export const MENSAJE_SIN_SEMANA_SIGUIENTE =
  'No hay una semana siguiente para copiar.';

// Semana no entera, menor a 1 o mayor que la duración de la rutina.
export class SemanaInvalida extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_SEMANA_INVALIDA);
    this.name = 'SemanaInvalida';
  }
}

// RN-32.
export class RepeticionesInvalidas extends DomainError {
  constructor(mensaje: string = MENSAJE_REPETICIONES_INVALIDAS) {
    super('VALIDACION', mensaje);
    this.name = 'RepeticionesInvalidas';
  }
}

// RN-32.
export class RirInvalido extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_RIR_INVALIDO);
    this.name = 'RirInvalido';
  }
}

// Copiar semana: la semana de origen es la última de la rutina.
export class SinSemanaSiguiente extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_SIN_SEMANA_SIGUIENTE);
    this.name = 'SinSemanaSiguiente';
  }
}
