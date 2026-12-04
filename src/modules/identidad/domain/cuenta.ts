export const ROLES_CUENTA = ['ENTRENADOR', 'ALUMNO'] as const;
export type RolCuenta = (typeof ROLES_CUENTA)[number];

export class Cuenta {
  constructor(
    public readonly id: number | null,
    public readonly correo: string,
    public readonly contrasenaHash: string,
    public readonly rol: RolCuenta,
    public readonly entrenadorId: number | null,
    public readonly alumnoId: number | null,
  ) {}
}
