import { DomainError } from '../../common/domain/domain.error';
import {
  ERROR_ALUMNO_REQUERIDO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../common/domain/mensajes-error';
import type { UsuarioAutenticado } from '../../identidad/presentation/decorators/usuario-autenticado.decorator';
import type { ListarRegistrosService } from '../application/listar-registros.service';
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
  let controlador: RegistrosController;

  beforeEach(() => {
    listar = jest.fn();
    listar.mockResolvedValue([]);
    controlador = new RegistrosController({ listar });
  });

  it.each([
    ['20', 20],
    ['0020', 20],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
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
});
