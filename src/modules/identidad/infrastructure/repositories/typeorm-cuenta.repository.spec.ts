import { QueryFailedError, Repository } from 'typeorm';
import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_CORREO_YA_EN_USO,
  ERROR_DNI_YA_TIENE_CUENTA,
} from '../../../common/domain/mensajes-error';
import { Cuenta } from '../../domain/cuenta';
import { Cuenta as CuentaEntity } from '../entities/cuenta.entity';
import { TypeOrmCuentaRepository } from './typeorm-cuenta.repository';

const DNI_SENSIBLE = '30123456';
const CORREO_SENSIBLE = 'lucas.medina@demo.test';

const crearErrorUnicidad = (
  detail: string,
): QueryFailedError & { driverError: { code: string } } => {
  const driverError = { code: '23505', detail } as {
    code: string;
    detail?: string;
  };
  const error = new QueryFailedError('INSERT INTO cuenta', [], driverError);

  Object.defineProperty(driverError, 'detail', {
    get() {
      throw new Error(`No se debe leer detail: ${detail}`);
    },
    enumerable: true,
  });

  return Object.assign(error, { driverError });
};

const crearRepositorio = () => {
  const save = jest.fn();
  const exists = jest.fn();
  const findOne = jest.fn();
  const repositorioTypeOrm = {
    save,
    exists,
    findOne,
  } as unknown as Repository<CuentaEntity>;

  return {
    adaptador: new TypeOrmCuentaRepository(repositorioTypeOrm),
    save,
    exists,
    findOne,
  };
};

const cuentaAlumno = () =>
  new Cuenta(null, CORREO_SENSIBLE, '$2b$10$hash-generado', 'ALUMNO', null, 20);

const capturarError = async (
  promesa: Promise<unknown>,
): Promise<DomainError> => {
  try {
    await promesa;
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

describe('TypeOrmCuentaRepository', () => {
  it('US-24: traduce 23505 a DNI ya tiene cuenta cuando el alumno ya tiene cuenta', async () => {
    const { adaptador, save, exists } = crearRepositorio();
    save.mockRejectedValue(
      crearErrorUnicidad(`Key (alumno_id)=(${DNI_SENSIBLE}) already exists.`),
    );
    exists.mockResolvedValue(true);

    const error = await capturarError(adaptador.guardar(cuentaAlumno()));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_DNI_YA_TIENE_CUENTA);
    expect(error.message).not.toContain(DNI_SENSIBLE);
    expect(error.message).not.toContain(CORREO_SENSIBLE);
    expect(exists).toHaveBeenCalledWith({ where: { alumno: { id: 20 } } });
  });

  it('US-24: traduce 23505 a correo ya en uso cuando el alumno no tiene cuenta', async () => {
    const { adaptador, save, exists } = crearRepositorio();
    save.mockRejectedValue(
      crearErrorUnicidad(`Key (correo)=(${CORREO_SENSIBLE}) already exists.`),
    );
    exists.mockResolvedValue(false);

    const error = await capturarError(adaptador.guardar(cuentaAlumno()));

    expect(error).toBeInstanceOf(DomainError);
    expect(error.tipo).toBe('VALIDACION');
    expect(error.message).toBe(ERROR_CORREO_YA_EN_USO);
    expect(error.message).not.toContain(DNI_SENSIBLE);
    expect(error.message).not.toContain(CORREO_SENSIBLE);
    expect(exists).toHaveBeenCalledWith({ where: { alumno: { id: 20 } } });
  });

  it('US-24: relanza un error de base distinto a 23505 sin consultar existencia', async () => {
    const { adaptador, save, exists } = crearRepositorio();
    const errorConexion = Object.assign(new Error('conexion perdida'), {
      driverError: { code: '08006' },
    });
    save.mockRejectedValue(errorConexion);

    await expect(adaptador.guardar(cuentaAlumno())).rejects.toBe(errorConexion);
    expect(exists).not.toHaveBeenCalled();
  });

  it('US-24: relanza un error que no es QueryFailedError', async () => {
    const { adaptador, save, exists } = crearRepositorio();
    const errorInesperado = new Error('fallo inesperado');
    save.mockRejectedValue(errorInesperado);

    await expect(adaptador.guardar(cuentaAlumno())).rejects.toBe(
      errorInesperado,
    );
    expect(exists).not.toHaveBeenCalled();
  });
});
