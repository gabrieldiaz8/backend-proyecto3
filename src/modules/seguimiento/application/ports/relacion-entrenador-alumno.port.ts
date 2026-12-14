export const RELACION_ENTRENADOR_ALUMNO_PORT = Symbol(
  'RELACION_ENTRENADOR_ALUMNO_PORT',
);

export interface RelacionEntrenadorAlumnoPort {
  esAlumnoDe(alumnoId: number, entrenadorId: number): Promise<boolean>;
}
