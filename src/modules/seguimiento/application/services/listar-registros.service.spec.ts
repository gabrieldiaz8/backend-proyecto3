import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_SIN_ACCESO_AL_ALUMNO } from '../../../common/domain/mensajes-error';
import { ListarRegistrosService } from './listar-registros.service';
import type { NombresPlanificacionPort } from '../ports/nombres-planificacion.port';
import type { RegistrosLecturaPort } from '../ports/registros-lectura.port';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

const ENTRENADOR: UsuarioConsultante = { rol: 'ENTRENADOR', entrenadorId: 7 };

describe('ListarRegistrosService', () => {
  let validarAcceso: ValidarAccesoAlumnoService;
  let esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  >;
  let listarPorAlumno: jest.MockedFunction<
    RegistrosLecturaPort['listarPorAlumno']
  >;
  let obtenerDetalle: jest.MockedFunction<
    RegistrosLecturaPort['obtenerDetalle']
  >;
  let obtenerNombresDeDias: jest.MockedFunction<
    NombresPlanificacionPort['obtenerNombresDeDias']
  >;
  let servicio: ListarRegistrosService;

  beforeEach(() => {
    esAlumnoDe = jest.fn();
    esAlumnoDe.mockResolvedValue(true);
    validarAcceso = new ValidarAccesoAlumnoService({ esAlumnoDe });
    listarPorAlumno = jest.fn();
    listarPorAlumno.mockResolvedValue([]);
    obtenerDetalle = jest.fn();
    obtenerNombresDeDias = jest.fn();
    obtenerNombresDeDias.mockResolvedValue([]);
    servicio = new ListarRegistrosService(
      validarAcceso,
      { listarPorAlumno, obtenerDetalle },
      { obtenerNombresDeDias },
    );
  });

  afterEach(() => {
    expect(obtenerDetalle).not.toHaveBeenCalled();
  });

  it('consulta los registros del alumno asociado al entrenador', async () => {
    listarPorAlumno.mockResolvedValue([
      { id: 10, fecha: '2026-12-07', diaId: 3 },
    ]);
    obtenerNombresDeDias.mockResolvedValue([
      { diaId: 3, nombreDia: 'Fuerza', nombreRutina: 'Rutina A' },
    ]);

    await expect(servicio.listar(ENTRENADOR, 20)).resolves.toEqual([
      {
        id: 10,
        fecha: '2026-12-07',
        diaNombre: 'Fuerza',
        rutinaNombre: 'Rutina A',
      },
    ]);
    expect(esAlumnoDe).toHaveBeenCalledWith(20, 7);
    expect(listarPorAlumno).toHaveBeenCalledWith(20);
  });

  it('consulta Registro con el id devuelto por el validador', async () => {
    const alumno: UsuarioConsultante = { rol: 'ALUMNO', alumnoId: 20 };

    await servicio.listar(alumno, 99);

    expect(listarPorAlumno).toHaveBeenCalledTimes(1);
    expect(listarPorAlumno).toHaveBeenCalledWith(20);
  });

  it('propaga el error de autorización sin consultar los puertos de lectura', async () => {
    const error = new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    jest.spyOn(validarAcceso, 'resolverAlumnoId').mockRejectedValue(error);

    await expect(servicio.listar(ENTRENADOR, 20)).rejects.toBe(error);
    expect(listarPorAlumno).not.toHaveBeenCalled();
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
  });

  it('devuelve un listado vacío sin consultar Planificación', async () => {
    await expect(servicio.listar(ENTRENADOR, 20)).resolves.toEqual([]);
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
  });

  it('agrupa días sin duplicados, cruza nombres por id y conserva el orden de Registro', async () => {
    const registros = [
      Object.freeze({ id: 12, fecha: '2026-12-07', diaId: 3 }),
      Object.freeze({ id: 11, fecha: '2026-12-07', diaId: 4 }),
      Object.freeze({ id: 10, fecha: '2026-12-06', diaId: 3 }),
      Object.freeze({ id: 9, fecha: '2026-12-05', diaId: 8 }),
    ];
    const nombres = [
      Object.freeze({
        diaId: 4,
        nombreDia: 'Movilidad',
        nombreRutina: 'Rutina B',
      }),
      Object.freeze({
        diaId: 3,
        nombreDia: 'Fuerza',
        nombreRutina: 'Rutina A',
      }),
    ];
    Object.freeze(registros);
    Object.freeze(nombres);
    listarPorAlumno.mockResolvedValue(registros);
    obtenerNombresDeDias.mockResolvedValue(nombres);

    await expect(servicio.listar(ENTRENADOR, 20)).resolves.toEqual([
      {
        id: 12,
        fecha: '2026-12-07',
        diaNombre: 'Fuerza',
        rutinaNombre: 'Rutina A',
      },
      {
        id: 11,
        fecha: '2026-12-07',
        diaNombre: 'Movilidad',
        rutinaNombre: 'Rutina B',
      },
      {
        id: 10,
        fecha: '2026-12-06',
        diaNombre: 'Fuerza',
        rutinaNombre: 'Rutina A',
      },
      { id: 9, fecha: '2026-12-05', diaNombre: null, rutinaNombre: null },
    ]);
    expect(obtenerNombresDeDias).toHaveBeenCalledTimes(1);
    expect(obtenerNombresDeDias).toHaveBeenCalledWith([3, 4, 8]);
  });

  it('conserva todos los registros si Planificación devuelve un arreglo vacío', async () => {
    listarPorAlumno.mockResolvedValue([
      { id: 10, fecha: '2026-12-07', diaId: 3 },
      { id: 8, fecha: '2026-12-06', diaId: 4 },
    ]);

    await expect(servicio.listar(ENTRENADOR, 20)).resolves.toEqual([
      { id: 10, fecha: '2026-12-07', diaNombre: null, rutinaNombre: null },
      { id: 8, fecha: '2026-12-06', diaNombre: null, rutinaNombre: null },
    ]);
  });

  it('propaga el error de Registro sin consultar Planificación', async () => {
    const error = new Error('falló la lectura de Registro');
    listarPorAlumno.mockRejectedValue(error);

    await expect(servicio.listar(ENTRENADOR, 20)).rejects.toBe(error);
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
  });

  it('propaga el error de Planificación', async () => {
    const error = new Error('falló la consulta de nombres');
    listarPorAlumno.mockResolvedValue([
      { id: 10, fecha: '2026-12-07', diaId: 3 },
    ]);
    obtenerNombresDeDias.mockRejectedValue(error);

    await expect(servicio.listar(ENTRENADOR, 20)).rejects.toBe(error);
  });
});
