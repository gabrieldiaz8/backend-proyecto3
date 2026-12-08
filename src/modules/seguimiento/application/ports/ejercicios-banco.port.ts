export const EJERCICIOS_BANCO_PORT = Symbol('EJERCICIOS_BANCO_PORT');

export interface EjercicioBancoResumenDto {
  id: number;
  nombre: string;
}

export interface EjerciciosBancoPort {
  /**
   * Consulta agrupada por ids del Banco. Omite ids inexistentes y devuelve
   * como máximo un resultado por id, sin garantizar el orden.
   */
  buscarPorIds(ids: number[]): Promise<EjercicioBancoResumenDto[]>;
}
