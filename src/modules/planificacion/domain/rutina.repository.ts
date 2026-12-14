import { Rutina } from './rutina';

export type RutinaGuardada = Rutina & { readonly id: number };

export abstract class RutinaRepository {
  abstract guardar(rutina: Rutina): Promise<RutinaGuardada>;
  abstract guardarVarias(rutinas: readonly Rutina[]): Promise<RutinaGuardada[]>;
  abstract eliminarBorrador(rutinaId: number): Promise<void>;
  abstract buscarPorId(id: number): Promise<RutinaGuardada | null>;
  // Incluye borradores. Ordena por fecha de inicio descendente, con los
  // borradores al final; a igual fecha, primero la última creada.
  abstract buscarPorAlumno(alumnoId: number): Promise<RutinaGuardada[]>;

  // Solo incluye rutinas publicadas y carga su estructura completa.
  abstract buscarPublicadasPorAlumno(
    alumnoId: number,
  ): Promise<RutinaGuardada[]>;
}
