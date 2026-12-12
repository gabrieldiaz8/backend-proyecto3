import type { RegistroEntrenamiento } from './registro-entrenamiento';

export interface RegistroEntrenamientoGuardado {
  readonly registro: RegistroEntrenamiento & { readonly id: number };
  readonly version: number;
}

export class ConflictoVersionRegistroEntrenamiento extends Error {
  constructor(
    public readonly registroId: number,
    public readonly versionEsperada: number,
  ) {
    super(
      `El registro de entrenamiento ${registroId} no coincide con la versión ${versionEsperada}.`,
    );
    this.name = 'ConflictoVersionRegistroEntrenamiento';
  }
}

export abstract class RegistroEntrenamientoRepository {
  abstract buscarPorAlumnoDiaYFecha(
    alumnoId: number,
    diaId: number,
    fecha: string,
  ): Promise<RegistroEntrenamientoGuardado | null>;

  // La versión es obligatoria cuando el agregado ya tiene identidad.
  abstract guardar(
    registro: RegistroEntrenamiento,
    versionEsperada?: number,
  ): Promise<RegistroEntrenamientoGuardado>;
}
