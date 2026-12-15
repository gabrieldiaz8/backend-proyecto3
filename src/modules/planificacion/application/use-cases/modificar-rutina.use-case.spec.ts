import { DomainError } from '../../../common/domain/domain.error';
import { RelojFijo } from '../../../common/domain/reloj';
import { AlumnoEntrenadorPort } from '../../domain/alumno-entrenador.port';
import { FechaUltimoRegistroPort } from '../../domain/fecha-ultimo-registro.port';
import { DuracionSuperponeConFuturaError } from '../../domain/errors/vigencia.errors';
import { Rutina } from '../../domain/rutina';
import {
  RutinaGuardada,
  RutinaRepository,
} from '../../domain/rutina.repository';
import { VigenciaService } from '../../domain/vigencia.service';
import { ModificarRutinaUseCase } from './modificar-rutina.use-case';

const HOY = '2026-12-12';
const ENTRENADOR_ID = 7;
const ALUMNO_ID = 3;

const crearPublicada = (
  id: number,
  fechaInicio: string,
  duracionSemanas = 4,
  fechaInicioFijada = false,
): RutinaGuardada =>
  Rutina.reconstituir({
    id,
    alumnoId: ALUMNO_ID,
    nombre: `Rutina ${id}`,
    descripcion: null,
    fechaInicio,
    fechaInicioFijada,
    duracionSemanas,
    estadoPublicacion: 'PUBLICADA',
  }) as RutinaGuardada;

const crearCaso = (
  rutina: RutinaGuardada,
  rutinasPublicadas: RutinaGuardada[] = [rutina],
  fechaUltimoRegistro: string | null = null,
  pertenece = true,
) => {
  const buscarPorId = jest
    .fn<Promise<RutinaGuardada | null>, [number]>()
    .mockResolvedValue(rutina);
  const buscarPublicadasPorAlumno = jest
    .fn<Promise<RutinaGuardada[]>, [number]>()
    .mockResolvedValue(rutinasPublicadas);
  const guardar = jest.fn<Promise<RutinaGuardada>, [Rutina]>((modificada) =>
    Promise.resolve(modificada as RutinaGuardada),
  );
  const guardarVarias = jest.fn((rutinas: readonly Rutina[]) =>
    Promise.resolve(rutinas.map((modificada) => modificada as RutinaGuardada)),
  );
  const rutinaRepository = {
    buscarPorId,
    buscarPorAlumno: jest.fn(),
    buscarPublicadasPorAlumno,
    guardar,
    guardarVarias,
    eliminarBorrador: jest.fn(),
  } as unknown as RutinaRepository;
  const verificarPertenencia = jest
    .fn<Promise<boolean>, [number, number]>()
    .mockResolvedValue(pertenece);
  const alumnoEntrenador = {
    perteneceAlEntrenador: verificarPertenencia,
  } as unknown as AlumnoEntrenadorPort;
  const consultarFechaUltimoRegistro = jest
    .fn<Promise<string | null>, [number]>()
    .mockResolvedValue(fechaUltimoRegistro);
  const fechaUltimoRegistroPort = {
    fechaUltimoRegistro: consultarFechaUltimoRegistro,
  } as unknown as FechaUltimoRegistroPort;
  const caso = new ModificarRutinaUseCase(
    alumnoEntrenador,
    rutinaRepository,
    fechaUltimoRegistroPort,
    new VigenciaService(),
    new RelojFijo(HOY),
  );

  return {
    caso,
    buscarPorId,
    guardar,
    guardarVarias,
    verificarPertenencia,
    consultarFechaUltimoRegistro,
  };
};

describe('ModificarRutinaUseCase', () => {
  it('modifica nombre y descripción y guarda la rutina', async () => {
    const rutina = crearPublicada(12, '2026-12-01');
    const { caso, guardar, consultarFechaUltimoRegistro } = crearCaso(rutina);

    await caso.ejecutar({
      entrenadorId: ENTRENADOR_ID,
      rutinaId: rutina.id,
      nombre: 'Fuerza',
      descripcion: 'Bloque 2',
    });

    const guardada = guardar.mock.calls[0]?.[0];
    expect(guardada?.nombre.valor).toBe('Fuerza');
    expect(guardada?.descripcion?.valor).toBe('Bloque 2');
    expect(consultarFechaUltimoRegistro).not.toHaveBeenCalled();
  });

  it('usa la última fecha registrada al cambiar la duración', async () => {
    const rutina = crearPublicada(12, '2026-11-30');
    const { caso, guardar, consultarFechaUltimoRegistro } = crearCaso(
      rutina,
      [rutina],
      '2026-12-08',
    );

    await caso.ejecutar({
      entrenadorId: ENTRENADOR_ID,
      rutinaId: rutina.id,
      duracionSemanas: 2,
    });

    expect(consultarFechaUltimoRegistro).toHaveBeenCalledWith(rutina.id);
    expect(guardar.mock.calls[0]?.[0].duracionSemanas.valor).toBe(2);
  });

  it('rechaza una edición si la rutina pertenece a otro entrenador', async () => {
    const rutina = crearPublicada(12, '2026-12-01');
    const { caso, guardar } = crearCaso(rutina, [rutina], null, false);

    await expect(
      caso.ejecutar({
        entrenadorId: ENTRENADOR_ID,
        rutinaId: rutina.id,
        nombre: 'Ajena',
      }),
    ).rejects.toMatchObject({ tipo: 'SIN_PERMISO' });
    expect(guardar).not.toHaveBeenCalled();
  });

  it('US-11: reajusta y guarda juntas la vigente y la futura automática', async () => {
    const vigente = crearPublicada(12, '2026-12-01');
    const futura = crearPublicada(13, '2026-12-29');
    const { caso, guardar, guardarVarias } = crearCaso(vigente, [
      vigente,
      futura,
    ]);

    const salida = await caso.ejecutar({
      entrenadorId: ENTRENADOR_ID,
      rutinaId: vigente.id,
      duracionSemanas: 5,
    });

    expect(guardar).not.toHaveBeenCalled();
    expect(guardarVarias).toHaveBeenCalledTimes(1);
    expect(guardarVarias.mock.calls[0]?.[0]).toHaveLength(2);
    expect(guardarVarias.mock.calls[0]?.[0][0].duracionSemanas.valor).toBe(5);
    expect(guardarVarias.mock.calls[0]?.[0][1].fechaInicio).toBe('2027-01-05');
    expect(salida).toEqual({
      id: futura.id,
      fechaInicio: '2027-01-05',
      fechaFin: '2027-02-01',
    });
  });

  it('US-11: rechaza el cambio si la rutina futura tiene fecha fijada y se superpone', async () => {
    const vigente = crearPublicada(12, '2026-11-30');
    const futura = crearPublicada(13, '2026-12-28', 4, true);
    const { caso, guardar, guardarVarias } = crearCaso(vigente, [
      vigente,
      futura,
    ]);

    await expect(
      caso.ejecutar({
        entrenadorId: ENTRENADOR_ID,
        rutinaId: vigente.id,
        duracionSemanas: 5,
      }),
    ).rejects.toBeInstanceOf(DuracionSuperponeConFuturaError);
    expect(guardar).not.toHaveBeenCalled();
    expect(guardarVarias).not.toHaveBeenCalled();
  });

  it('devuelve 404 de dominio cuando la rutina no existe', async () => {
    const rutina = crearPublicada(12, '2026-12-01');
    const { caso, buscarPorId, guardar } = crearCaso(rutina);
    buscarPorId.mockResolvedValue(null);

    await expect(
      caso.ejecutar({ entrenadorId: ENTRENADOR_ID, rutinaId: 99, nombre: 'X' }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(guardar).not.toHaveBeenCalled();
  });
});
