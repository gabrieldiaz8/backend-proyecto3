import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DatosUsuarioLogin,
  LoginRepository,
} from '../../domain/login.repository';
import { Cuenta as CuentaEntity } from '../entities/cuenta.entity';

type FilaLogin = {
  cuentaId: number;
  contrasenaHash: string;
  rol: string;
  entrenadorId: number | null;
  entrenadorNombre: string | null;
  entrenadorApellido: string | null;
  alumnoId: number | null;
  alumnoNombre: string | null;
  alumnoApellido: string | null;
};

@Injectable()
export class TypeOrmLoginRepository extends LoginRepository {
  constructor(
    @InjectRepository(CuentaEntity)
    private readonly repositorio: Repository<CuentaEntity>,
  ) {
    super();
  }

  async buscarDatosUsuarioPorCorreo(
    correo: string,
  ): Promise<DatosUsuarioLogin | null> {
    const fila = await this.repositorio
      .createQueryBuilder('cuenta')
      .leftJoin('cuenta.entrenador', 'entrenador')
      .leftJoin('cuenta.alumno', 'alumno')
      .select('cuenta.id', 'cuentaId')
      .addSelect('cuenta.contrasenaHash', 'contrasenaHash')
      .addSelect('cuenta.rol', 'rol')
      .addSelect('entrenador.id', 'entrenadorId')
      .addSelect('entrenador.nombre', 'entrenadorNombre')
      .addSelect('entrenador.apellido', 'entrenadorApellido')
      .addSelect('alumno.id', 'alumnoId')
      .addSelect('alumno.nombre', 'alumnoNombre')
      .addSelect('alumno.apellido', 'alumnoApellido')
      .where('cuenta.correo = :correo', { correo })
      .getRawOne<FilaLogin>();

    return fila ? this.aDominio(fila) : null;
  }

  private aDominio(fila: FilaLogin): DatosUsuarioLogin | null {
    if (typeof fila.cuentaId !== 'number' || !fila.contrasenaHash) {
      return null;
    }

    const entrenadorCompleto =
      typeof fila.entrenadorId === 'number' &&
      typeof fila.entrenadorNombre === 'string' &&
      typeof fila.entrenadorApellido === 'string';

    const alumnoCompleto =
      typeof fila.alumnoId === 'number' &&
      typeof fila.alumnoNombre === 'string' &&
      typeof fila.alumnoApellido === 'string';

    if (fila.rol === 'ENTRENADOR' && entrenadorCompleto && !alumnoCompleto) {
      return {
        cuentaId: fila.cuentaId,
        contrasenaHash: fila.contrasenaHash,
        rol: 'ENTRENADOR',
        usuarioId: fila.entrenadorId as number,
        nombre: fila.entrenadorNombre as string,
        apellido: fila.entrenadorApellido as string,
      };
    }

    if (fila.rol === 'ALUMNO' && alumnoCompleto && !entrenadorCompleto) {
      return {
        cuentaId: fila.cuentaId,
        contrasenaHash: fila.contrasenaHash,
        rol: 'ALUMNO',
        usuarioId: fila.alumnoId as number,
        nombre: fila.alumnoNombre as string,
        apellido: fila.alumnoApellido as string,
      };
    }

    return null;
  }
}
