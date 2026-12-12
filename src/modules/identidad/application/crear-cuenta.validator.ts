import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_DATOS_INVALIDOS } from '../../common/domain/mensajes-error';

export interface EntradaCrearCuenta {
  email?: unknown;
  password?: unknown;
  dni?: unknown;
}

export interface DatosCrearCuenta {
  correo: string;
  contrasena: string;
  dni: string;
}

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_DNI = /^\d{7,8}$/;
const LARGO_MINIMO_CONTRASENA = 8;
const LARGO_MAXIMO_CORREO = 254;

@Injectable()
export class CrearCuentaValidator {
  validar(entrada: EntradaCrearCuenta): DatosCrearCuenta {
    const { email, password, dni } = entrada ?? {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof dni !== 'string'
    ) {
      throw new DomainError('VALIDACION', ERROR_DATOS_INVALIDOS);
    }

    const correo = email.trim().toLowerCase();

    if (
      !FORMATO_CORREO.test(correo) ||
      correo.length > LARGO_MAXIMO_CORREO ||
      password.length < LARGO_MINIMO_CONTRASENA ||
      !FORMATO_DNI.test(dni)
    ) {
      throw new DomainError('VALIDACION', ERROR_DATOS_INVALIDOS);
    }

    return { correo, contrasena: password, dni };
  }
}
