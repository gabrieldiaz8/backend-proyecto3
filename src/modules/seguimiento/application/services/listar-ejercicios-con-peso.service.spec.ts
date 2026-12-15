import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { ListarEjerciciosConPesoService } from './listar-ejercicios-con-peso.service';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import type { PesosRegistradosPort } from '../ports/pesos-registrados.port';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

const ALUMNO: UsuarioConsultante = { rol: 'ALUMNO', alumnoId: 20 };
const ENTRENADOR: UsuarioConsultante = { rol: 'ENTRENADOR', entrenadorId: 7 };
const EJERCICIOS = [
  Object.freeze({ id: 4, nombre: 'Águila' }),
  Object.freeze({ id: 11, nombre: 'aguila' }),
  Object.freeze({ id: 2, nombre: 'Zancada' }),
  Object.freeze({ id: 99, nombre: 'Extra' }),
];

describe('ListarEjerciciosConPesoService', () => {
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const listarEjercicioIdsConPeso: jest.MockedFunction<
    PesosRegistradosPort['listarEjercicioIdsConPeso']
  > = jest.fn();
  const obtenerPesos: jest.MockedFunction<
    PesosRegistradosPort['obtenerPesos']
  > = jest.fn();
  const buscarPorIds: jest.MockedFunction<EjerciciosBancoPort['buscarPorIds']> =
    jest.fn();
  let validarAcceso: ValidarAccesoAlumnoService;
  let servicio: ListarEjerciciosConPesoService;

  beforeEach(() => {
    esAlumnoDe.mockReset().mockResolvedValue(true);
    listarEjercicioIdsConPeso.mockReset().mockResolvedValue([]);
    obtenerPesos.mockReset();
    buscarPorIds.mockReset().mockResolvedValue([]);
    validarAcceso = new ValidarAccesoAlumnoService({ esAlumnoDe });
    servicio = new ListarEjerciciosConPesoService(
      validarAcceso,
      { listarEjercicioIdsConPeso, obtenerPesos },
      { buscarPorIds },
    );
  });

  afterEach(() => {
    expect(obtenerPesos).not.toHaveBeenCalled();
  });

  it('usa el id autorizado del alumno aunque se solicite otro', async () => {
    listarEjercicioIdsConPeso.mockResolvedValue([4]);
    buscarPorIds.mockResolvedValue([EJERCICIOS[0]]);

    await expect(servicio.listar(ALUMNO, 90)).resolves.toEqual([
      { ejercicioId: 4, nombre: 'Águila' },
    ]);
    expect(listarEjercicioIdsConPeso).toHaveBeenCalledWith(20);
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it('permite al entrenador consultar un alumno asociado', async () => {
    listarEjercicioIdsConPeso.mockResolvedValue([4]);

    await expect(servicio.listar(ENTRENADOR, 20)).resolves.toEqual([
      { ejercicioId: 4, nombre: null },
    ]);
    expect(esAlumnoDe).toHaveBeenCalledWith(20, 7);
    expect(listarEjercicioIdsConPeso).toHaveBeenCalledWith(20);
  });

  it('propaga el error de acceso sin consultar pesos ni Banco', async () => {
    const error = new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    jest.spyOn(validarAcceso, 'resolverAlumnoId').mockRejectedValue(error);

    await expect(servicio.listar(ENTRENADOR, 20)).rejects.toBe(error);
    expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it('devuelve un listado vacío sin consultar Banco si Registro no devuelve ids', async () => {
    await expect(servicio.listar(ALUMNO)).resolves.toEqual([]);
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'agrupa la consulta y obtiene el mismo orden con entradas invertidas (%s)',
    async (invertir) => {
      const ids = [32, 2, 11, 4, 30];
      const ejercicios = [...EJERCICIOS];
      if (invertir) {
        ids.reverse();
        ejercicios.reverse();
      }
      Object.freeze(ids);
      Object.freeze(ejercicios);
      listarEjercicioIdsConPeso.mockResolvedValue(ids);
      buscarPorIds.mockResolvedValue(ejercicios);

      await expect(servicio.listar(ALUMNO)).resolves.toEqual([
        { ejercicioId: 4, nombre: 'Águila' },
        { ejercicioId: 11, nombre: 'aguila' },
        { ejercicioId: 2, nombre: 'Zancada' },
        { ejercicioId: 30, nombre: null },
        { ejercicioId: 32, nombre: null },
      ]);
      expect(buscarPorIds).toHaveBeenCalledTimes(1);
      expect(buscarPorIds).toHaveBeenCalledWith(ids);
    },
  );

  it('conserva todos los ids con nombre nulo si Banco no devuelve resultados', async () => {
    listarEjercicioIdsConPeso.mockResolvedValue([9, 3]);

    await expect(servicio.listar(ALUMNO)).resolves.toEqual([
      { ejercicioId: 3, nombre: null },
      { ejercicioId: 9, nombre: null },
    ]);
  });

  it('propaga el error del puerto de pesos y omite Banco', async () => {
    const error = new Error('falló la lectura de ids con peso');
    listarEjercicioIdsConPeso.mockRejectedValue(error);

    await expect(servicio.listar(ALUMNO)).rejects.toBe(error);
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it('propaga el error de Banco', async () => {
    const error = new Error('falló la consulta de nombres');
    listarEjercicioIdsConPeso.mockResolvedValue([4]);
    buscarPorIds.mockRejectedValue(error);

    await expect(servicio.listar(ALUMNO)).rejects.toBe(error);
  });
});
