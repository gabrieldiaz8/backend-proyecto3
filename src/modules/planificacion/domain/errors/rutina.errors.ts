import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';

export const MENSAJE_NOMBRE_RUTINA_REQUERIDO = 'La rutina necesita un nombre.';
export const MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO =
  'El nombre no puede superar los 100 caracteres.';
export const MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA =
  'La descripción no puede superar los 500 caracteres.';
export const MENSAJE_DURACION_RUTINA_INVALIDA =
  'La duración debe ser de al menos 1 semana.';
export const MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA =
  'La duración no puede superar las 52 semanas.';
export const MENSAJE_RUTINA_FINALIZADA =
  'No se puede modificar una rutina finalizada.';
export const MENSAJE_RUTINA_SIN_EJERCICIOS = 'La rutina no tiene ejercicios.';
export const MENSAJE_FECHA_SOLO_RUTINA_FUTURA =
  'Solo se puede cambiar la fecha de inicio de una rutina futura.';
export const MENSAJE_RUTINA_NO_ENCONTRADA = 'La rutina no existe.';
export const MENSAJE_SOLO_ELIMINAR_RUTINA_BORRADOR =
  'Solo se puede eliminar una rutina en borrador.';

export const mensajeAcortamientoConRegistros = (semana: number): string =>
  `No se puede acortar la rutina a menos de ${semana} semanas: ya hay registros cargados en la semana ${semana}.`;

export class NombreRutinaInvalido extends DomainError {
  constructor(mensaje: string = MENSAJE_NOMBRE_RUTINA_REQUERIDO) {
    super('VALIDACION', mensaje);
    this.name = 'NombreRutinaInvalido';
  }
}

export class DescripcionRutinaInvalida extends DomainError {
  constructor(mensaje: string = MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA) {
    super('VALIDACION', mensaje);
    this.name = 'DescripcionRutinaInvalida';
  }
}

export class DuracionRutinaInvalida extends DomainError {
  constructor(mensaje: string = MENSAJE_DURACION_RUTINA_INVALIDA) {
    super('VALIDACION', mensaje);
    this.name = 'DuracionRutinaInvalida';
  }
}

export class RutinaFinalizada extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_RUTINA_FINALIZADA);
    this.name = 'RutinaFinalizada';
  }
}

export class RutinaSinEjercicios extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_RUTINA_SIN_EJERCICIOS);
    this.name = 'RutinaSinEjercicios';
  }
}

export class RutinaNoEsFutura extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_FECHA_SOLO_RUTINA_FUTURA);
    this.name = 'RutinaNoEsFutura';
  }
}

export class RutinaNoEncontrada extends DomainError {
  constructor() {
    super('NO_ENCONTRADO', MENSAJE_RUTINA_NO_ENCONTRADA);
    this.name = 'RutinaNoEncontrada';
  }
}

export class RutinaNoSePuedeAcortarPorRegistros extends DomainError {
  constructor(ultimaSemanaConRegistros: number) {
    super(
      'VALIDACION',
      mensajeAcortamientoConRegistros(ultimaSemanaConRegistros),
    );
    this.name = 'RutinaNoSePuedeAcortarPorRegistros';
  }
}

export class RutinaNoEsBorrador extends DomainError {
  constructor() {
    super('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    this.name = 'RutinaNoEsBorrador';
  }
}

export class RutinaNoSePuedeEliminar extends DomainError {
  constructor() {
    super('VALIDACION', MENSAJE_SOLO_ELIMINAR_RUTINA_BORRADOR);
    this.name = 'RutinaNoSePuedeEliminar';
  }
}
