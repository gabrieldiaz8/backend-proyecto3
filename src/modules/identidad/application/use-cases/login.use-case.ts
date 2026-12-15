import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_CREDENCIALES_INVALIDAS } from '../../../common/domain/mensajes-error';
import { RolCuenta } from '../../domain/cuenta';
import {
  DatosUsuarioLogin,
  LoginRepository,
} from '../../domain/login.repository';
import { HashService } from '../../infrastructure/security/hash.service';
import { TokenService } from '../../infrastructure/security/token.service';

export interface LoginEntrada {
  email?: unknown;
  password?: unknown;
}

export interface LoginSalida {
  token: string;
  rol: RolCuenta;
  usuario: {
    id: number;
    nombre: string;
    apellido: string;
  };
}

@Injectable()
export class LoginUseCase {
  private hashFalso: Promise<string> | null = null;

  constructor(
    private readonly loginRepository: LoginRepository,
    private readonly hashService: HashService,
    private readonly tokenService: TokenService,
  ) {}

  async ejecutar(entrada: LoginEntrada): Promise<LoginSalida> {
    const { email, password } = entrada ?? {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new DomainError('NO_AUTENTICADO', ERROR_CREDENCIALES_INVALIDAS);
    }

    const correo = email.trim().toLowerCase();

    if (correo.length === 0 || password.length === 0) {
      throw new DomainError('NO_AUTENTICADO', ERROR_CREDENCIALES_INVALIDAS);
    }

    const datos =
      await this.loginRepository.buscarDatosUsuarioPorCorreo(correo);

    if (!datos) {
      await this.hashService.comparar(password, await this.obtenerHashFalso());
      throw new DomainError('NO_AUTENTICADO', ERROR_CREDENCIALES_INVALIDAS);
    }

    const coincide = await this.hashService.comparar(
      password,
      datos.contrasenaHash,
    );

    if (!coincide) {
      throw new DomainError('NO_AUTENTICADO', ERROR_CREDENCIALES_INVALIDAS);
    }

    return this.armarRespuesta(datos);
  }

  private obtenerHashFalso(): Promise<string> {
    if (this.hashFalso === null) {
      this.hashFalso = this.hashService.hashear(
        'hash-falso-para-tiempo-constante',
      );
    }

    return this.hashFalso;
  }

  private armarRespuesta(datos: DatosUsuarioLogin): LoginSalida {
    const token = this.tokenService.firmar({
      sub: datos.cuentaId,
      rol: datos.rol,
      usuario_id: datos.usuarioId,
    });

    return {
      token,
      rol: datos.rol,
      usuario: {
        id: datos.usuarioId,
        nombre: datos.nombre,
        apellido: datos.apellido,
      },
    };
  }
}
