import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_ALUMNO_NO_ENCONTRADO,
  ERROR_CORREO_YA_EN_USO,
  ERROR_DNI_YA_TIENE_CUENTA,
} from '../../../common/domain/mensajes-error';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { CuentaRepository } from '../../domain/cuenta.repository';
import { TokenService } from '../../infrastructure/security/token.service';
import { CrearCuentaFactory } from '../crear-cuenta.factory';
import {
  CrearCuentaValidator,
  EntradaCrearCuenta,
} from '../crear-cuenta.validator';

export interface CrearCuentaSalida {
  token: string;
  rol: 'ALUMNO';
  usuario: {
    id: number;
    nombre: string;
    apellido: string;
  };
}

@Injectable()
export class CrearCuentaUseCase {
  constructor(
    private readonly validator: CrearCuentaValidator,
    private readonly alumnoRepository: AlumnoRepository,
    private readonly cuentaRepository: CuentaRepository,
    private readonly factory: CrearCuentaFactory,
    private readonly tokenService: TokenService,
  ) {}

  async ejecutar(entrada: EntradaCrearCuenta): Promise<CrearCuentaSalida> {
    const datos = this.validator.validar(entrada);

    const alumnoConCuenta = await this.alumnoRepository.buscarPorDni(datos.dni);
    if (!alumnoConCuenta) {
      throw new DomainError('VALIDACION', ERROR_ALUMNO_NO_ENCONTRADO);
    }

    if (alumnoConCuenta.tieneCuenta) {
      throw new DomainError('VALIDACION', ERROR_DNI_YA_TIENE_CUENTA);
    }

    const cuentaExistente = await this.cuentaRepository.buscarPorCorreo(
      datos.correo,
    );
    if (cuentaExistente) {
      throw new DomainError('VALIDACION', ERROR_CORREO_YA_EN_USO);
    }

    const cuenta = await this.factory.crear(datos, alumnoConCuenta.alumno.id);
    const cuentaGuardada = await this.cuentaRepository.guardar(cuenta);

    const token = this.tokenService.firmar({
      sub: cuentaGuardada.id as number,
      rol: 'ALUMNO',
      usuario_id: alumnoConCuenta.alumno.id,
    });

    return {
      token,
      rol: 'ALUMNO',
      usuario: {
        id: alumnoConCuenta.alumno.id,
        nombre: alumnoConCuenta.alumno.nombre,
        apellido: alumnoConCuenta.alumno.apellido,
      },
    };
  }
}
