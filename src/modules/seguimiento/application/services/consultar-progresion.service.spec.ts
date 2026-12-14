import {
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import type { PesoRegistrado } from '../../domain/progresion';
import { ConsultarProgresionService } from './consultar-progresion.service';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import type { PesosRegistradosPort } from '../ports/pesos-registrados.port';
import type { RelacionEntrenadorAlumnoPort } from '../ports/relacion-entrenador-alumno.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

const ALUMNO: UsuarioConsultante = { rol: 'ALUMNO', alumnoId: 20 };
const ENTRENADOR: UsuarioConsultante = { rol: 'ENTRENADOR', entrenadorId: 7 };
const EJERCICIO = Object.freeze({ id: 8, nombre: 'Sentadilla' });
const AJENO = Object.freeze({ id: 12, nombre: 'Zancada' });
const FECHA = '2026-12-01';
const PESOS_INVALIDOS: PesoRegistrado[] = [null, NaN, Infinity, -Infinity].map(
  (peso) => ({ fecha: FECHA, peso }),
);

describe('ConsultarProgresionService', () => {
  const esAlumnoDe: jest.MockedFunction<
    RelacionEntrenadorAlumnoPort['esAlumnoDe']
  > = jest.fn();
  const obtenerPesos: jest.MockedFunction<
    PesosRegistradosPort['obtenerPesos']
  > = jest.fn();
  const listarEjercicioIdsConPeso: jest.MockedFunction<
    PesosRegistradosPort['listarEjercicioIdsConPeso']
  > = jest.fn();
  const buscarPorIds: jest.MockedFunction<EjerciciosBancoPort['buscarPorIds']> =
    jest.fn();
  const servicio = new ConsultarProgresionService(
    new ValidarAccesoAlumnoService({ esAlumnoDe }),
    { obtenerPesos, listarEjercicioIdsConPeso },
    { buscarPorIds },
  );

  beforeEach(() => {
    esAlumnoDe.mockReset().mockResolvedValue(true);
    obtenerPesos.mockReset().mockResolvedValue([]);
    listarEjercicioIdsConPeso.mockReset();
    buscarPorIds.mockReset().mockResolvedValue([EJERCICIO]);
  });

  afterEach(() => {
    expect(listarEjercicioIdsConPeso).not.toHaveBeenCalled();
  });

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
    'rechaza el id de ejercicio inválido %s antes de leer datos',
    async (id) => {
      await expect(servicio.consultar(ALUMNO, id)).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: ERROR_VALIDACION_POR_DEFECTO,
      });
      expect(obtenerPesos).not.toHaveBeenCalled();
      expect(buscarPorIds).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, 90])(
    'consulta al alumno autenticado aunque solicite %s',
    async (alumnoSolicitado) => {
      await servicio.consultar(ALUMNO, 8, alumnoSolicitado);
      expect(obtenerPesos).toHaveBeenCalledWith(20, 8);
      expect(esAlumnoDe).not.toHaveBeenCalled();
    },
  );

  it('consulta al alumno asociado al entrenador', async () => {
    await servicio.consultar(ENTRENADOR, 8, 20);
    expect(esAlumnoDe).toHaveBeenCalledWith(20, 7);
    expect(obtenerPesos).toHaveBeenCalledWith(20, 8);
  });

  it('deniega el acceso a un alumno ajeno antes de leer datos', async () => {
    esAlumnoDe.mockResolvedValue(false);
    await expect(servicio.consultar(ENTRENADOR, 8, 20)).rejects.toMatchObject({
      tipo: 'SIN_PERMISO',
      message: ERROR_SIN_ACCESO_AL_ALUMNO,
    });
    expect(obtenerPesos).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it('aplica RN-18 sobre los pesos históricos sin modificar los datos', async () => {
    const pesos = [
      Object.freeze({ fecha: '2026-12-03', peso: 0 }),
      Object.freeze({ fecha: FECHA, peso: 2 }),
      Object.freeze({ fecha: '2026-12-02', peso: 5.125 }),
      Object.freeze({ fecha: FECHA, peso: 7.375 }),
    ];
    const ejercicios = [AJENO, EJERCICIO];
    Object.freeze(pesos);
    Object.freeze(ejercicios);
    obtenerPesos.mockResolvedValue(pesos);
    buscarPorIds.mockResolvedValue(ejercicios);

    await expect(servicio.consultar(ALUMNO, 8)).resolves.toEqual({
      ejercicio: EJERCICIO,
      puntos: [
        { fecha: FECHA, pesoMaximo: 7.375 },
        { fecha: '2026-12-02', pesoMaximo: 5.125 },
        { fecha: '2026-12-03', pesoMaximo: 0 },
      ],
    });
    expect(buscarPorIds).toHaveBeenCalledTimes(1);
    expect(buscarPorIds).toHaveBeenCalledWith([8]);
  });

  it.each([{ pesos: [] }, { pesos: PESOS_INVALIDOS }])(
    'devuelve el ejercicio existente sin puntos si no hay pesos válidos',
    async ({ pesos }) => {
      obtenerPesos.mockResolvedValue(pesos);
      await expect(servicio.consultar(ALUMNO, 8)).resolves.toEqual({
        ejercicio: EJERCICIO,
        puntos: [],
      });
    },
  );

  it.each([4.25, 0])(
    'conserva el peso histórico %s de un ejercicio sin nombre',
    async (peso) => {
      buscarPorIds.mockResolvedValue([AJENO]);
      obtenerPesos.mockResolvedValue([{ fecha: FECHA, peso }]);
      await expect(servicio.consultar(ALUMNO, 8)).resolves.toEqual({
        ejercicio: { id: 8, nombre: null },
        puntos: [{ fecha: FECHA, pesoMaximo: peso }],
      });
    },
  );

  it.each([{ pesos: [] }, { pesos: PESOS_INVALIDOS }])(
    'informa que el ejercicio no existe cuando tampoco tiene historial válido',
    async ({ pesos }) => {
      buscarPorIds.mockResolvedValue([]);
      obtenerPesos.mockResolvedValue(pesos);
      await expect(servicio.consultar(ALUMNO, 8)).rejects.toMatchObject({
        tipo: 'NO_ENCONTRADO',
        message: ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
      });
    },
  );

  it('propaga errores inesperados de autorización sin leer pesos ni nombres', async () => {
    const error = new Error('falló la consulta de pertenencia');
    esAlumnoDe.mockRejectedValue(error);
    await expect(servicio.consultar(ENTRENADOR, 8, 20)).rejects.toBe(error);
    expect(obtenerPesos).not.toHaveBeenCalled();
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it('propaga errores de Registro sin consultar Banco', async () => {
    const error = new Error('falló la consulta de pesos');
    obtenerPesos.mockRejectedValue(error);
    await expect(servicio.consultar(ALUMNO, 8)).rejects.toBe(error);
    expect(buscarPorIds).not.toHaveBeenCalled();
  });

  it('propaga errores de Banco aunque haya historial válido', async () => {
    const error = new Error('falló la consulta a Banco');
    obtenerPesos.mockResolvedValue([{ fecha: FECHA, peso: 0 }]);
    buscarPorIds.mockRejectedValue(error);
    await expect(servicio.consultar(ALUMNO, 8)).rejects.toBe(error);
  });
});
