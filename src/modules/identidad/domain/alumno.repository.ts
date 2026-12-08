import { AlumnoConCuenta, AlumnoResumen } from './alumno';

export abstract class AlumnoRepository {
  abstract buscarPorDni(dni: string): Promise<AlumnoConCuenta | null>;
  abstract listarPorEntrenador(entrenadorId: number): Promise<AlumnoResumen[]>;
  abstract existeDeEntrenador(
    alumnoId: number,
    entrenadorId: number,
  ): Promise<boolean>;
}
