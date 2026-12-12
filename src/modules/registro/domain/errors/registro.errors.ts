import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';

export class PesoInvalido extends DomainError {
  constructor(mensaje = 'El peso no puede ser negativo.') {
    super('VALIDACION', mensaje);
    this.name = 'PesoInvalido';
  }
}

export class RepeticionesInvalidas extends DomainError {
  constructor() {
    super(
      'VALIDACION',
      'Las repeticiones deben ser un número entero mayor a 0.',
    );
    this.name = 'RepeticionesInvalidas';
  }
}

export class FechaRegistroInvalida extends DomainError {
  constructor(mensaje = ERROR_VALIDACION_POR_DEFECTO) {
    super('VALIDACION', mensaje);
    this.name = 'FechaRegistroInvalida';
  }
}

export class NumeroSerieInvalido extends DomainError {
  constructor(mensaje = ERROR_VALIDACION_POR_DEFECTO) {
    super('VALIDACION', mensaje);
    this.name = 'NumeroSerieInvalido';
  }
}

export class NumeroSerieDuplicado extends DomainError {
  constructor() {
    super('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    this.name = 'NumeroSerieDuplicado';
  }
}
