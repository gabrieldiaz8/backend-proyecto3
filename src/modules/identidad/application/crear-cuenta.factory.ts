import { Injectable } from '@nestjs/common';
import { Cuenta } from '../domain/cuenta';
import { HashService } from '../infrastructure/security/hash.service';
import { DatosCrearCuenta } from './crear-cuenta.validator';

@Injectable()
export class CrearCuentaFactory {
  constructor(private readonly hashService: HashService) {}

  async crear(datos: DatosCrearCuenta, alumnoId: number): Promise<Cuenta> {
    const correo = datos.correo.trim().toLowerCase();
    const contrasenaHash = await this.hashService.hashear(datos.contrasena);

    return new Cuenta(null, correo, contrasenaHash, 'ALUMNO', null, alumnoId);
  }
}
