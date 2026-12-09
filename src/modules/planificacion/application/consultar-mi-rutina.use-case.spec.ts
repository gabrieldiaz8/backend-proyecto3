import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { RelojFijo } from '../../common/domain/reloj';
import { Rutina } from '../domain/rutina';
import type {
  RutinaGuardada,
  RutinaRepository,
} from '../domain/rutina.repository';
import { ConsultarMiRutinaUseCase } from './consultar-mi-rutina.use-case';

const ALUMNO_ID = 20;
const HOY = '2026-06-15';

function publicada(id: number, fechaInicio: string): RutinaGuardada {
  const rutina = Rutina.reconstituir({
    id,
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 1,
    estadoPublicacion: 'PUBLICADA',
  });

  return Object.assign(rutina, { id });
}

function preparar(hoy = HOY, rutinas: RutinaGuardada[] = []) {
  const repositorio: jest.Mocked<RutinaRepository> = {
    guardar: jest.fn(),
    buscarPorId: jest.fn(),
    buscarPorAlumno: jest.fn(),
    buscarPublicadasPorAlumno: jest.fn(),
  };
  repositorio.buscarPublicadasPorAlumno.mockResolvedValue(rutinas);
  const reloj = new RelojFijo(hoy);
  const leerHoy = jest.spyOn(reloj, 'hoy');

  return {
    caso: new ConsultarMiRutinaUseCase(repositorio, reloj),
    repositorio,
    leerHoy,
  };
}

describe('ConsultarMiRutinaUseCase', () => {
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rechaza el alumno inválido %s antes de leer el reloj o consultar',
    async (id) => {
      const { caso, repositorio, leerHoy } = preparar();

      await expect(caso.ejecutar(id)).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message: ERROR_VALIDACION_POR_DEFECTO,
      });
      expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([]);
      expect(leerHoy).not.toHaveBeenCalled();
    },
  );

  it('devuelve null si el alumno no tiene rutinas publicadas', async () => {
    const { caso, repositorio } = preparar();

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toBeNull();
    expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([
      [ALUMNO_ID],
    ]);
  });

  it.each([
    ['2026-06-09', false],
    ['2026-06-10', true],
    ['2026-06-13', true],
    ['2026-06-16', true],
    ['2026-06-17', false],
  ])('evalúa la vigencia real el %s', async (hoy, vigente) => {
    const rutina = publicada(1, '2026-06-10');
    const { caso } = preparar(hoy, [rutina]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toBe(
      vigente ? rutina : null,
    );
  });

  it('selecciona la vigente entre publicadas sin mutarlas, con una consulta y una lectura del reloj', async () => {
    const vigente = publicada(2, '2026-06-12');
    const rutinas = [
      publicada(3, '2026-06-21'),
      publicada(1, '2026-06-01'),
      vigente,
    ];
    rutinas.forEach((rutina) => Object.freeze(rutina));
    Object.freeze(rutinas);
    const { caso, repositorio, leerHoy } = preparar(HOY, rutinas);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toBe(vigente);
    expect(leerHoy).toHaveBeenCalledTimes(1);
    expect(repositorio.buscarPublicadasPorAlumno.mock.calls).toEqual([
      [ALUMNO_ID],
    ]);
    expect(repositorio.buscarPorId.mock.calls).toEqual([]);
    expect(repositorio.buscarPorAlumno.mock.calls).toEqual([]);
    expect(repositorio.guardar.mock.calls).toEqual([]);
  });

  it('selecciona la siguiente rutina en su fecha de inicio', async () => {
    const anterior = publicada(1, '2026-06-01');
    const siguiente = publicada(2, '2026-06-08');
    const { caso } = preparar('2026-06-08', [anterior, siguiente]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toBe(siguiente);
  });

  it('devuelve null durante el intervalo entre dos rutinas', async () => {
    const { caso } = preparar('2026-06-08', [
      publicada(1, '2026-06-01'),
      publicada(2, '2026-06-09'),
    ]);

    await expect(caso.ejecutar(ALUMNO_ID)).resolves.toBeNull();
  });

  it('propaga el error original del repositorio', async () => {
    const { caso, repositorio } = preparar();
    const error = new Error('Falló la lectura de rutinas.');
    repositorio.buscarPublicadasPorAlumno.mockRejectedValue(error);

    await expect(caso.ejecutar(ALUMNO_ID)).rejects.toBe(error);
  });
});
