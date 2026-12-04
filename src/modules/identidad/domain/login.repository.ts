import { RolCuenta } from './cuenta';

export interface DatosUsuarioLogin {
  cuentaId: number;
  contrasenaHash: string;
  rol: RolCuenta;
  usuarioId: number;
  nombre: string;
  apellido: string;
}

// El e2e del adaptador (iteración 10) debe verificar que un ENTRENADOR y un ALUMNO
// de la semilla devuelvan su nombre y apellido correctos.
export abstract class LoginRepository {
  abstract buscarDatosUsuarioPorCorreo(
    correo: string,
  ): Promise<DatosUsuarioLogin | null>;
}
