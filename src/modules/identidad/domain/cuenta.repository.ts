import { Cuenta } from './cuenta';

export abstract class CuentaRepository {
  abstract buscarPorCorreo(correo: string): Promise<Cuenta | null>;
  abstract guardar(cuenta: Cuenta): Promise<Cuenta>;
}
