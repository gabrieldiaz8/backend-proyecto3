export const REGISTROS_LECTURA_PORT = Symbol('REGISTROS_LECTURA_PORT');

export interface RegistroResumenDto {
  id: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  diaId: number;
}

export interface SeriePlanCopiadoDto {
  numero: number;
  repeticiones: number;
}

/** Copia histórica guardada por Registro al crearlo. */
export interface PlanCopiadoDto {
  semana: number;
  rir: number | null;
  /** Orden ascendente por número de serie. */
  series: SeriePlanCopiadoDto[];
}

export interface SerieRealizadaDto {
  numero: number;
  /** Cero es un peso registrado válido. null indica que el peso no se cargó. */
  peso: number | null;
  repeticiones: number | null;
}

export interface EjercicioRegistroDetalleDto {
  ejercicioRutinaId: number;
  ejercicioBancoId: number;
  observacion: string | null;
  /** null cuando el ejercicio se incorporó después de crear el registro. */
  plan: PlanCopiadoDto | null;
  /** Orden ascendente por número de serie. */
  series: SerieRealizadaDto[];
}

export interface RegistroDetalleDto {
  id: number;
  /** Identificador del alumno propietario del registro. */
  alumnoId: number;
  diaId: number;
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string;
  observacionGeneral: string | null;
  /** Orden de guardado proporcionado por Registro. */
  ejercicios: EjercicioRegistroDetalleDto[];
}

export interface RegistrosLecturaPort {
  /** Orden descendente por fecha y, en caso de empate, por id descendente. */
  listarPorAlumno(alumnoId: number): Promise<RegistroResumenDto[]>;

  /** Devuelve null si el registro no existe. */
  obtenerDetalle(registroId: number): Promise<RegistroDetalleDto | null>;
}
