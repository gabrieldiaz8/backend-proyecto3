export const ROLES_CUENTA = ['ENTRENADOR', 'ALUMNO'] as const;
export type RolCuenta = (typeof ROLES_CUENTA)[number];

const MENSAJE_CUENTA_INVALIDA =
  'Cuenta inválida: el rol no coincide con el vínculo.';

export class Cuenta {
  constructor(
    public readonly id: number | null,
    public readonly correo: string,
    public readonly contrasenaHash: string,
    public readonly rol: RolCuenta,
    public readonly entrenadorId: number | null,
    public readonly alumnoId: number | null,
  ) {
    if (!Cuenta.vinculoEsCoherente(rol, entrenadorId, alumnoId)) {
      throw new Error(MENSAJE_CUENTA_INVALIDA);
    }
  }

  private static vinculoEsCoherente(
    rol: RolCuenta,
    entrenadorId: number | null,
    alumnoId: number | null,
  ): boolean {
    if (rol === 'ALUMNO') {
      return alumnoId !== null && entrenadorId === null;
    }

    if (rol === 'ENTRENADOR') {
      return entrenadorId !== null && alumnoId === null;
    }

    return false;
  }
}
