export abstract class AlumnoEntrenadorPort {
  // Devuelve false tanto si el alumno es ajeno como si no existe.
  abstract perteneceAlEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean>;
}
