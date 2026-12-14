import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_EJERCICIO_NO_EXISTE_EN_BANCO } from '../../../common/domain/mensajes-error';

export const MENSAJE_NOMBRE_DIA_REQUERIDO =
  'El día de entrenamiento necesita un nombre.';
export const MENSAJE_NOMBRE_DIA_DEMASIADO_LARGO =
  'El nombre no puede superar los 100 caracteres.';
export const MENSAJE_ORDEN_INVALIDO = 'El orden no es válido.';
export const MENSAJE_DESCANSO_INVALIDO =
  'El descanso debe ser un número entero entre 1 y 3600 segundos.';
export const MENSAJE_INDICACIONES_DEMASIADO_LARGAS =
  'Las indicaciones no pueden superar los 500 caracteres.';
export const MENSAJE_EJERCICIO_REPETIDO =
  'El ejercicio ya está en este día de entrenamiento.';
export const MENSAJE_DIA_NO_ENCONTRADO =
  'El día de entrenamiento no existe en la rutina.';
export const MENSAJE_EJERCICIO_NO_ENCONTRADO =
  'El ejercicio no existe en la rutina.';

export class NombreDiaInvalido extends DomainError {
  constructor(mensaje: string = MENSAJE_NOMBRE_DIA_REQUERIDO) {
    super('VALIDACION', mensaje);
    this.name = 'NombreDiaInvalido';
  }
}

export class OrdenInvalido extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_ORDEN_INVALIDO);
    this.name = 'OrdenInvalido';
  }
}

export class DescansoInvalido extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_DESCANSO_INVALIDO);
    this.name = 'DescansoInvalido';
  }
}

export class IndicacionesInvalidas extends DomainError {
  constructor(mensaje: string = MENSAJE_INDICACIONES_DEMASIADO_LARGAS) {
    super('VALIDACION', mensaje);
    this.name = 'IndicacionesInvalidas';
  }
}

export class EjercicioRepetido extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_EJERCICIO_REPETIDO);
    this.name = 'EjercicioRepetido';
  }
}

export class DiaNoEncontrado extends DomainError {
  constructor() {
    super('NO_ENCONTRADO', MENSAJE_DIA_NO_ENCONTRADO);
    this.name = 'DiaNoEncontrado';
  }
}

export class EjercicioNoEncontrado extends DomainError {
  constructor() {
    super('NO_ENCONTRADO', MENSAJE_EJERCICIO_NO_ENCONTRADO);
    this.name = 'EjercicioNoEncontrado';
  }
}

// RN-10: solo se planifican ejercicios del banco.
export class EjercicioBancoNoEncontrado extends DomainError {
  constructor() {
    super('NO_ENCONTRADO', ERROR_EJERCICIO_NO_EXISTE_EN_BANCO);
    this.name = 'EjercicioBancoNoEncontrado';
  }
}
