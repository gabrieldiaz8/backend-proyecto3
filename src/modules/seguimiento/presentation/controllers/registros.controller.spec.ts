import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_REGISTRO_NO_EXISTE,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import type { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import type { ListarRegistrosService } from '../../application/services/listar-registros.service';
import type { ObtenerDetalleRegistroService } from '../../application/services/obtener-detalle-registro.service';
import { RegistrosController } from './registros.controller';

const ENTRENADOR: UsuarioAutenticado = {
  cuentaId: 1,
  rol: 'ENTRENADOR',
  entrenadorId: 7,
};
const ALUMNO: UsuarioAutenticado = {
  cuentaId: 2,
  rol: 'ALUMNO',
  alumnoId: 20,
};

const CONSULTAS_INVALIDAS: Record<string, unknown>[] = [
  { alumno_id: '' },
  { alumno_id: ' ' },
  { alumno_id: ' 20' },
  { alumno_id: '20 ' },
  { alumno_id: '20\n' },
  { alumno_id: '-20' },
  { alumno_id: '+20' },
  { alumno_id: '0' },
  { alumno_id: '000' },
  { alumno_id: '20.5' },
  { alumno_id: '20abc' },
  { alumno_id: 'Infinity' },
  { alumno_id: '1e2' },
  { alumno_id: '0x14' },
  { alumno_id: '2147483648' },
  { alumno_id: '9007199254740991' },
  { alumno_id: '9007199254740992' },
  { alumno_id: ['20', '21'] },
  { alumno_id: ['20'] },
  { alumno_id: { id: '20' } },
  { alumno_id: 20 },
  { alumno_id: null },
  { 'alumno_id[]': '20' },
  { alumno_id: '20', 'alumno_id[id]': '21' },
];

describe('RegistrosController', () => {
  let listar: jest.MockedFunction<ListarRegistrosService['listar']>;
  let obtener: jest.MockedFunction<ObtenerDetalleRegistroService['obtener']>;
  let controlador: RegistrosController;

  beforeEach(() => {
    listar = jest.fn();
    listar.mockResolvedValue([]);
    obtener = jest.fn();
    controlador = new RegistrosController({ listar }, { obtener });
  });

  it.each([
    ['20', 20],
    ['0020', 20],
    ['2147483647', 2_147_483_647],
  ])('convierte el id decimal %s y lo delega', async (valor, id) => {
    await controlador.listar(ENTRENADOR, { alumno_id: valor });
    expect(listar).toHaveBeenCalledTimes(1);
    expect(listar).toHaveBeenCalledWith(ENTRENADOR, id);
  });

  it('delega al servicio el id ausente para un entrenador', async () => {
    const error = new DomainError('VALIDACION', ERROR_ALUMNO_REQUERIDO);
    listar.mockRejectedValue(error);

    await expect(controlador.listar(ENTRENADOR, {})).rejects.toBe(error);
    expect(listar).toHaveBeenCalledWith(ENTRENADOR, undefined);
  });

  it.each(CONSULTAS_INVALIDAS)(
    'rechaza el parámetro inválido para entrenador %p',
    async (consulta) => {
      const resultado = controlador.listar(ENTRENADOR, consulta);
      await expect(resultado).rejects.toBeInstanceOf(DomainError);
      await expect(resultado).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: ERROR_VALIDACION_POR_DEFECTO,
      });
      expect(listar).not.toHaveBeenCalled();
    },
  );

  it.each([{}, { alumno_id: '99' }, ...CONSULTAS_INVALIDAS])(
    'consulta el historial del alumno sin usar los parámetros %p',
    async (consulta) => {
      await controlador.listar(ALUMNO, consulta);
      expect(listar).toHaveBeenCalledTimes(1);
      expect(listar).toHaveBeenCalledWith(ALUMNO);
    },
  );

  it('mapea los nombres, conserva los nulos y respeta el orden', async () => {
    listar.mockResolvedValue([
      {
        id: 12,
        fecha: '2026-12-07',
        diaNombre: 'Fuerza',
        rutinaNombre: 'Rutina A',
      },
      { id: 11, fecha: '2026-12-07', diaNombre: null, rutinaNombre: null },
    ]);

    await expect(controlador.listar(ALUMNO, {})).resolves.toEqual([
      {
        id: 12,
        fecha: '2026-12-07',
        dia_nombre: 'Fuerza',
        rutina_nombre: 'Rutina A',
      },
      { id: 11, fecha: '2026-12-07', dia_nombre: null, rutina_nombre: null },
    ]);
  });

  it('devuelve un arreglo vacío si no hay registros', async () => {
    await expect(controlador.listar(ALUMNO, {})).resolves.toEqual([]);
  });

  it('propaga un error inesperado del servicio', async () => {
    const error = new Error('falló la consulta del historial');
    listar.mockRejectedValue(error);

    await expect(controlador.listar(ALUMNO, {})).rejects.toBe(error);
  });

  describe('obtenerDetalle', () => {
    const DETALLE = {
      id: 42,
      fecha: '2026-12-07',
      dia: { id: 3, nombre: null },
      rutinaNombre: null,
      observacionGeneral: null,
      ejercicios: [
        {
          ejercicioRutinaId: 9,
          ejercicio: { id: 6, nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
          observacion: 'Controlar el descenso',
          plan: {
            semana: 2,
            rir: null,
            series: [{ numero: 1, repeticiones: 8, datoInterno: true }],
          },
          series: [
            { numero: 2, peso: 0, repeticiones: 10 },
            { numero: 3, peso: null, repeticiones: null },
          ],
        },
        {
          ejercicioRutinaId: 3,
          ejercicio: { id: 7, nombre: null },
          observacion: null,
          plan: null,
          series: [],
        },
        {
          ejercicioRutinaId: 4,
          ejercicio: { id: 8, nombre: 'Press' },
          observacion: null,
          plan: { semana: 2, rir: 0, series: [] },
          series: [],
        },
      ],
      alumnoId: 20,
    };

    afterEach(() => {
      expect(listar).not.toHaveBeenCalled();
    });

    it.each([ENTRENADOR, ALUMNO])(
      'delega el usuario y el id numérico para $rol',
      async (usuario) => {
        obtener.mockResolvedValue(DETALLE);

        await controlador.obtenerDetalle(usuario, '0042');

        expect(obtener).toHaveBeenCalledTimes(1);
        expect(obtener).toHaveBeenCalledWith(usuario, 42);
      },
    );

    it.each([
      '0',
      '-1',
      '1.5',
      '',
      ' ',
      '42 ',
      '42\n',
      '42abc',
      '1e2',
      '0x2a',
      'NaN',
      'Infinity',
      '9007199254740992',
    ])('rechaza el id inválido %p sin delegar', async (id) => {
      const resultado = controlador.obtenerDetalle(ENTRENADOR, id);

      await expect(resultado).rejects.toBeInstanceOf(DomainError);
      await expect(resultado).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: ERROR_VALIDACION_POR_DEFECTO,
      });
      expect(obtener).not.toHaveBeenCalled();
    });

    it('mapea el contrato HTTP y conserva el historial sin modificar la entrada', async () => {
      const detalle = structuredClone(DETALLE);
      obtener.mockResolvedValue(detalle);

      await expect(
        controlador.obtenerDetalle(ALUMNO, '42'),
      ).resolves.toStrictEqual({
        id: 42,
        fecha: '2026-12-07',
        dia: { id: 3, nombre: null },
        rutina_nombre: null,
        observacion_general: null,
        ejercicios: [
          {
            ejercicio_rutina_id: 9,
            ejercicio: { id: 6, nombre: 'Sentadilla' },
            observacion: 'Controlar el descenso',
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
            ejercicio_rutina_id: 3,
            ejercicio: { id: 7, nombre: null },
            observacion: null,
            plan: null,
            series: [],
          },
          {
            ejercicio_rutina_id: 4,
            ejercicio: { id: 8, nombre: 'Press' },
            observacion: null,
            plan: { semana: 2, rir: 0, series: [] },
            series: [],
          },
        ],
      });
      expect(detalle).toStrictEqual(DETALLE);
    });

    it.each([
      new DomainError('NO_ENCONTRADO', ERROR_REGISTRO_NO_EXISTE),
      new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO),
      new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO),
      new Error('falló la consulta de detalle'),
    ])('propaga sin cambios el error %s del servicio', async (error) => {
      obtener.mockRejectedValue(error);

      await expect(controlador.obtenerDetalle(ALUMNO, '42')).rejects.toBe(
        error,
      );
    });
  });
});
