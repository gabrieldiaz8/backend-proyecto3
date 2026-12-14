export type RolConsultante = 'ENTRENADOR' | 'ALUMNO';

export interface UsuarioConsultante {
  rol: RolConsultante;
  alumnoId?: number;
  entrenadorId?: number;
}
