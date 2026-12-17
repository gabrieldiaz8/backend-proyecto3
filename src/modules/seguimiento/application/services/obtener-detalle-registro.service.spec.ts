import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_REGISTRO_NO_EXISTE,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { ObtenerDetalleRegistroService } from './obtener-detalle-registro.service';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import type { NombresPlanificacionPort } from '../ports/nombres-planificacion.port';
import type {
  RegistroDetalleDto,
  RegistrosLecturaPort,
} from '../ports/registros-lectura.port';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

const ALUMNO: UsuarioConsultante = { rol: 'ALUMNO', alumnoId: 5 };
const ENTRENADOR: UsuarioConsultante = { rol: 'ENTRENADOR', entrenadorId: 7 };
const EJERCICIO_HISTORICO = {
  ejercicioRutinaId: 30,
  ejercicioBancoId: 9,
  observacion: 'Primera sesión',
  plan: { semana: 2, rir: null, series: [{ numero: 1, repeticiones: 8 }] },
  series: [
    { numero: 2, peso: 0, repeticiones: 10 },
    { numero: 3, peso: null, repeticiones: null },
  ],
};
const REGISTRO: RegistroDetalleDto = {
  id: 42,
  alumnoId: 5,
  diaId: 3,
  fecha: '2026-12-07',
  observacionGeneral: null,
  ejercicios: [
    EJERCICIO_HISTORICO,
    {
      ejercicioRutinaId: 10,
      ejercicioBancoId: 2,
      observacion: null,
      plan: null,
      series: [],
    },
    {
      ejercicioRutinaId: 20,
      ejercicioBancoId: 9,
      observacion: null,
      plan: { semana: 2, rir: 0, series: [] },
      series: [],
    },
    {
      ejercicioRutinaId: 50,
      ejercicioBancoId: 6,
      observacion: null,
      plan: null,
      series: [],
    },
  ],
};
const DIA = { diaId: 3, nombreDia: 'Fuerza', nombreRutina: 'Rutina A' };
const EJERCICIOS_BANCO = [
  { id: 2, nombre: 'Press' },
  { id: 9, nombre: 'Sentadilla' },
];

describe('ObtenerDetalleRegistroService', () => {
  const obtenerDetalle: jest.MockedFunction<
    RegistrosLecturaPort['obtenerDetalle']
  > = jest.fn();
  const listarPorAlumno: jest.MockedFunction<
    RegistrosLecturaPort['listarPorAlumno']
  > = jest.fn();
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const obtenerNombresDeDias: jest.MockedFunction<
    NombresPlanificacionPort['obtenerNombresDeDias']
  > = jest.fn();
  const buscarPorIds: jest.MockedFunction<EjerciciosBancoPort['buscarPorIds']> =
    jest.fn();
  const servicio = new ObtenerDetalleRegistroService(
    new ValidarAccesoAlumnoService({ esAlumnoDe }),
    { obtenerDetalle, listarPorAlumno },
    { obtenerNombresDeDias },
    { buscarPorIds },
  );

  beforeEach(() => {
    obtenerDetalle.mockReset().mockResolvedValue(structuredClone(REGISTRO));
    listarPorAlumno.mockReset();
    esAlumnoDe.mockReset().mockResolvedValue(true);
    obtenerNombresDeDias.mockReset().mockResolvedValue([DIA]);
    buscarPorIds.mockReset().mockResolvedValue(EJERCICIOS_BANCO);
  });

  async function esperarRechazo(
    error: DomainError,
    operacion: Promise<unknown>,
  ) {
    await expect(operacion).rejects.toBeInstanceOf(DomainError);
    await expect(operacion).rejects.toMatchObject({
      tipo: error.tipo,
      message: error.message,
    });
    expect(obtenerNombresDeDias).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  }

  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    2_147_483_648,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rechaza el id de registro inválido %s antes de consultar los puertos',
    async (id) => {
      await esperarRechazo(
        new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO),
        servicio.obtener(ALUMNO, id),
      );
      expect(obtenerDetalle).not.toHaveBeenCalled();
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it('rechaza un registro inexistente antes de consultar pertenencia', async () => {
    obtenerDetalle.mockResolvedValue(null);
    await esperarRechazo(
      new DomainError('NO_ENCONTRADO', ERROR_REGISTRO_NO_EXISTE),
      servicio.obtener(ENTRENADOR, 42),
    );
    expect(obtenerDetalle).toHaveBeenCalledWith(42);
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it('devuelve al propietario el detalle con nombres actuales y datos históricos', async () => {
    const registro = structuredClone(REGISTRO);
    const dias = [structuredClone(DIA)];
    const banco = structuredClone(EJERCICIOS_BANCO);
    obtenerDetalle.mockResolvedValue(registro);
    obtenerNombresDeDias.mockResolvedValue(dias);
    buscarPorIds.mockResolvedValue(banco);

    await expect(servicio.obtener(ALUMNO, 42)).resolves.toEqual({
      id: 42,
      fecha: '2026-12-07',
      dia: { id: 3, nombre: 'Fuerza' },
      rutinaNombre: 'Rutina A',
      observacionGeneral: null,
      ejercicios: [
        {
          ejercicioRutinaId: 30,
          ejercicio: { id: 9, nombre: 'Sentadilla' },
          observacion: 'Primera sesión',
          plan: {
            semana: 2,
            rir: null,
            series: [{ numero: 1, repeticiones: 8 }],
          },
          series: [
            { numero: 2, peso: 0, repeticiones: 10 },
            { numero: 3, peso: null, repeticiones: null },
          ],
        },
        {
          ejercicioRutinaId: 10,
          ejercicio: { id: 2, nombre: 'Press' },
          observacion: null,
          plan: null,
          series: [],
        },
        {
          ejercicioRutinaId: 20,
          ejercicio: { id: 9, nombre: 'Sentadilla' },
          observacion: null,
          plan: { semana: 2, rir: 0, series: [] },
          series: [],
        },
        {
          ejercicioRutinaId: 50,
          ejercicio: { id: 6, nombre: null },
          observacion: null,
          plan: null,
          series: [],
        },
      ],
    });
    expect(obtenerDetalle).toHaveBeenCalledWith(42);
    expect(esAlumnoDe).not.toHaveBeenCalled();
    expect(obtenerNombresDeDias).toHaveBeenCalledWith([3]);
    expect(buscarPorIds).toHaveBeenCalledTimes(1);
    expect(buscarPorIds).toHaveBeenCalledWith([9, 2, 6]);
    expect(registro).toEqual(REGISTRO);
    expect(dias).toEqual([DIA]);
    expect(banco).toEqual(EJERCICIOS_BANCO);
  });

  it('autoriza al entrenador mediante el id del propietario del registro', async () => {
    await expect(servicio.obtener(ENTRENADOR, 42)).resolves.toMatchObject({
      id: 42,
    });
    expect(esAlumnoDe).toHaveBeenCalledTimes(1);
    expect(esAlumnoDe).toHaveBeenCalledWith(5, 7);
  });

  it('rechaza a un alumno que pide un registro ajeno', async () => {
    await esperarRechazo(
      new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO),
      servicio.obtener({ rol: 'ALUMNO', alumnoId: 99 }, 42),
    );
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it('rechaza al entrenador ajeno al propietario', async () => {
    esAlumnoDe.mockResolvedValue(false);
    await esperarRechazo(
      new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO),
      servicio.obtener(ENTRENADOR, 42),
    );
    expect(esAlumnoDe).toHaveBeenCalledWith(5, 7);
  });

  it('rechaza una identidad autenticada inconsistente', async () => {
    await esperarRechazo(
      new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL),
      servicio.obtener({ rol: 'ENTRENADOR' }, 42),
    );
    expect(esAlumnoDe).not.toHaveBeenCalled();
  });

  it('conserva el id del día con nombres nulos cuando Planificación no lo devuelve', async () => {
    obtenerNombresDeDias.mockResolvedValue([{ ...DIA, diaId: 99 }]);
    await expect(servicio.obtener(ALUMNO, 42)).resolves.toMatchObject({
      dia: { id: 3, nombre: null },
      rutinaNombre: null,
    });
  });

  it('omite la consulta a Banco si el registro no contiene ejercicios', async () => {
    obtenerDetalle.mockResolvedValue({ ...REGISTRO, ejercicios: [] });
    await expect(servicio.obtener(ALUMNO, 42)).resolves.toMatchObject({
      ejercicios: [],
    });
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it.each([
    ['Registro', obtenerDetalle],
    ['autorización', esAlumnoDe],
    ['Planificación', obtenerNombresDeDias],
    ['Banco', buscarPorIds],
  ] as const)('propaga el error original de %s', async (origen, consulta) => {
    const error = new Error(`Falló ${origen}`);
    consulta.mockRejectedValue(error);
    await expect(servicio.obtener(ENTRENADOR, 42)).rejects.toBe(error);
  });
});
