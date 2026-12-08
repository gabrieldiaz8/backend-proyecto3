export const REGISTROS_LECTURA_PORT = Symbol('REGISTROS_LECTURA_PORT');

export interface RegistroResumenDto {
  id: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  diaId: number;
}

export interface RegistrosLecturaPort {
  /** Orden descendente por fecha y, en caso de empate, por id descendente. */
  listarPorAlumno(alumnoId: number): Promise<RegistroResumenDto[]>;
}
