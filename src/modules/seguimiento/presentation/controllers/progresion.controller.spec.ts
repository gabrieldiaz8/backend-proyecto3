import { DomainError } from '../../../common/domain/domain.error';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import type { UsuarioAutenticado } from '../../../identidad/presentation/decorators/usuario-autenticado.decorator';
import type { ConsultarProgresionService } from '../../application/services/consultar-progresion.service';
import type { ListarEjerciciosConPesoService } from '../../application/services/listar-ejercicios-con-peso.service';
import { ProgresionController } from './progresion.controller';

const ALUMNO: UsuarioAutenticado = { cuentaId: 1, rol: 'ALUMNO', alumnoId: 20 };
const ENTRENADOR: UsuarioAutenticado = {
  cuentaId: 2,
  rol: 'ENTRENADOR',
  entrenadorId: 7,
};
const IDS_INVALIDOS = [
  '',
  ' ',
  '0',
  '-1',
  '1.5',
  ' 8',
  '8\n',
  'abc',
  '1e2',
  '0x08',
  '9007199254740992',
  ['8'],
  ['8', '9'],
  { id: '8' },
  8,
  null,
].map((valor) => ({ valor }));
const ERROR_VALIDACION = {
  tipo: 'VALIDACION',
  message: ERROR_VALIDACION_POR_DEFECTO,
};

describe('ProgresionController', () => {
  const listar: jest.MockedFunction<ListarEjerciciosConPesoService['listar']> =
    jest.fn();
  const consultar: jest.MockedFunction<
    ConsultarProgresionService['consultar']
  > = jest.fn();
  const controlador = new ProgresionController({ listar }, { consultar });

  beforeEach(() => {
    listar.mockReset().mockResolvedValue([]);
    consultar
      .mockReset()
      .mockResolvedValue({ ejercicio: { id: 8, nombre: null }, puntos: [] });
  });

  it('mapea el selector sin reordenar ni modificar los ejercicios recibidos', async () => {
    const ejercicios = [
      Object.freeze({ ejercicioId: 9, nombre: 'Sentadilla', alumnoId: 20 }),
      Object.freeze({ ejercicioId: 1, nombre: null }),
    ];
    Object.freeze(ejercicios);
    listar.mockResolvedValue(ejercicios);
    await expect(
      controlador.listarEjercicios(ENTRENADOR, { alumno_id: '0020' }),
    ).resolves.toStrictEqual([
      { ejercicio_id: 9, nombre: 'Sentadilla' },
      { ejercicio_id: 1, nombre: null },
    ]);
    expect(listar).toHaveBeenCalledWith(ENTRENADOR, 20);
    expect(consultar).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { alumno_id: '99' },
    { alumno_id: '' },
    { alumno_id: ['20', '21'] },
    { 'alumno_id[]': '20' },
  ])('ignora alumno_id de ALUMNO en ambos endpoints %p', async (consulta) => {
    await expect(
      controlador.listarEjercicios(ALUMNO, consulta),
    ).resolves.toEqual([]);
    expect(listar).toHaveBeenCalledWith(ALUMNO, undefined);
    expect(consultar).not.toHaveBeenCalled();

    await expect(
      controlador.consultar(ALUMNO, { ...consulta, ejercicio_id: '0008' }),
    ).resolves.toStrictEqual({
      ejercicio: { id: 8, nombre: null },
      puntos: [],
    });
    expect(consultar).toHaveBeenCalledWith(ALUMNO, 8, undefined);
    expect(listar).toHaveBeenCalledTimes(1);
  });

  it('delega alumno_id ausente de ENTRENADOR y propaga el error del servicio', async () => {
    const error = new DomainError('VALIDACION', ERROR_ALUMNO_REQUERIDO);
    listar.mockRejectedValue(error);
    consultar.mockRejectedValue(error);
    await expect(controlador.listarEjercicios(ENTRENADOR, {})).rejects.toBe(
      error,
    );
    await expect(
      controlador.consultar(ENTRENADOR, { ejercicio_id: '8' }),
    ).rejects.toBe(error);
    expect(listar).toHaveBeenCalledWith(ENTRENADOR, undefined);
    expect(consultar).toHaveBeenCalledWith(ENTRENADOR, 8, undefined);
  });

  it.each(IDS_INVALIDOS)(
    'rechaza alumno_id inválido para ENTRENADOR %p',
    async ({ valor }) => {
      await expect(
        controlador.listarEjercicios(ENTRENADOR, { alumno_id: valor }),
      ).rejects.toMatchObject(ERROR_VALIDACION);
      await expect(
        controlador.consultar(ENTRENADOR, {
          ejercicio_id: '8',
          alumno_id: valor,
        }),
      ).rejects.toMatchObject(ERROR_VALIDACION);
      expect(listar).not.toHaveBeenCalled();
      expect(consultar).not.toHaveBeenCalled();
    },
  );

  it.each([{ valor: undefined }, ...IDS_INVALIDOS])(
    'rechaza ejercicio_id ausente o inválido %p',
    async ({ valor }) => {
      const consulta = valor === undefined ? {} : { ejercicio_id: valor };
      await expect(
        controlador.consultar(ALUMNO, consulta),
      ).rejects.toMatchObject(ERROR_VALIDACION);
      await expect(
        controlador.consultar(ENTRENADOR, { ...consulta, alumno_id: '20' }),
      ).rejects.toMatchObject(ERROR_VALIDACION);
      expect(consultar).not.toHaveBeenCalled();
    },
  );

  it('rechaza ids con corchetes incluso junto a un id válido', async () => {
    const alumno = { alumno_id: '20', 'alumno_id[]': '21' };
    await expect(
      controlador.listarEjercicios(ENTRENADOR, alumno),
    ).rejects.toMatchObject(ERROR_VALIDACION);
    await expect(
      controlador.consultar(ENTRENADOR, { ...alumno, ejercicio_id: '8' }),
    ).rejects.toMatchObject(ERROR_VALIDACION);
    await expect(
      controlador.consultar(ALUMNO, {
        ejercicio_id: '8',
        'ejercicio_id[]': '9',
      }),
    ).rejects.toMatchObject(ERROR_VALIDACION);
    expect(listar).not.toHaveBeenCalled();
    expect(consultar).not.toHaveBeenCalled();
  });

  it('mapea los puntos de ENTRENADOR preservando fechas, pesos y orden', async () => {
    const puntos = [
      Object.freeze({ fecha: '2026-12-01', pesoMaximo: 8.125, interno: true }),
      Object.freeze({ fecha: '2026-12-02', pesoMaximo: 0 }),
    ];
    Object.freeze(puntos);
    consultar.mockResolvedValue(
      Object.freeze({
        ejercicio: Object.freeze({
          id: 8,
          nombre: 'Sentadilla',
          interno: true,
        }),
        puntos,
        alumnoId: 20,
      }),
    );
    await expect(
      controlador.consultar(ENTRENADOR, { alumno_id: '20', ejercicio_id: '8' }),
    ).resolves.toStrictEqual({
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      puntos: [
        { fecha: '2026-12-01', peso_maximo: 8.125 },
        { fecha: '2026-12-02', peso_maximo: 0 },
      ],
    });
    expect(consultar).toHaveBeenCalledWith(ENTRENADOR, 8, 20);
    expect(listar).not.toHaveBeenCalled();
  });

  it.each([
    new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO),
    new DomainError('NO_ENCONTRADO', ERROR_EJERCICIO_NO_EXISTE_EN_BANCO),
    new Error('falló la consulta'),
  ])('propaga intacto el error %s', async (error) => {
    listar.mockRejectedValue(error);
    consultar.mockRejectedValue(error);
    await expect(
      controlador.listarEjercicios(ENTRENADOR, { alumno_id: '20' }),
    ).rejects.toBe(error);
    await expect(
      controlador.consultar(ENTRENADOR, { alumno_id: '20', ejercicio_id: '8' }),
    ).rejects.toBe(error);
  });
});
