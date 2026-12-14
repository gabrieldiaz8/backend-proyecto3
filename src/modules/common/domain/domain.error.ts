export type TipoErrorDominio =
  | 'NO_AUTENTICADO'
  | 'SIN_PERMISO'
  | 'NO_ENCONTRADO'
  | 'VALIDACION';

export class DomainError extends Error {
  constructor(
    public readonly tipo: TipoErrorDominio,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'DomainError';
  }
}
