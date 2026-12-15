import { EjercicioBancoQueryService } from '../../../banco/application/ejercicio-banco-query.service';
import type { EjercicioBancoRepository } from '../../../banco/domain/ejercicio-banco.repository';
import { EjercicioBanco } from '../../../banco/domain/ejercicio-banco';
import { DiaEntrenamiento } from '../../../planificacion/domain/dia-entrenamiento';
import { EjercicioRutina } from '../../../planificacion/domain/ejercicio-rutina';
import { Rutina } from '../../../planificacion/domain/rutina';
import type {
  RutinaGuardada,
  RutinaRepository,
} from '../../../planificacion/domain/rutina.repository';
import { PlanificacionRegistroAdapter } from './planificacion-registro.adapter';

const ALUMNO_ID = 3;
const HOY = '2026-12-12';
const INICIO = '2026-11-28';
const DIA_ID = 5;

const dia = DiaEntrenamiento.reconstituir({
  id: DIA_ID,
  nombre: 'Pierna',
  orden: 1,
  eliminado: false,
  ejercicios: [
    EjercicioRutina.reconstituir({
      id: 32,
      ejercicioBancoId: 9,
      orden: 2,
      descansoSegundos: null,
      indicaciones: null,
      eliminado: false,
    }),
    EjercicioRutina.reconstituir({
      id: 33,
      ejercicioBancoId: 10,
      orden: 1,
      descansoSegundos: null,
      indicaciones: null,
      eliminado: true,
    }),
    EjercicioRutina.reconstituir({
      id: 31,
      ejercicioBancoId: 8,
      orden: 1,
      descansoSegundos: null,
      indicaciones: null,
      eliminado: false,
      series: [
        { id: 1, semana: 1, numero: 2, repeticiones: 8 },
        { id: 2, semana: 1, numero: 1, repeticiones: 10 },
        { id: 3, semana: 2, numero: 1, repeticiones: 6 },
      ],
    }),
  ],
});

function publicada(
  id: number,
  fechaInicio: string,
  duracionSemanas: number,
  dias: DiaEntrenamiento[],
): RutinaGuardada {
  return Object.assign(
    Rutina.reconstituir({
      id,
      alumnoId: ALUMNO_ID,
      fechaInicio,
      duracionSemanas,
      dias,
      nombre: 'Rutina',
      descripcion: null,
      fechaInicioFijada: true,
      estadoPublicacion: 'PUBLICADA',
      semanas: [
        { id: 1, numero: 1, rir: 0 },
        { id: 2, numero: 2, rir: 2 },
      ],
    }),
    { id },
  );
}

describe(PlanificacionRegistroAdapter.name, () => {
  const rutinas = {
    buscarPublicadasPorAlumno: jest.fn(),
    buscarPorAlumno: jest.fn(),
    buscarPorId: jest.fn(),
    guardar: jest.fn(),
    guardarVarias: jest.fn(),
    eliminarBorrador: jest.fn(),
  } satisfies jest.Mocked<RutinaRepository>;
  const ejerciciosBanco = {
    obtenerPorIds: jest.fn(),
    buscar: jest.fn(),
    listarGruposMusculares: jest.fn(),
  } satisfies jest.Mocked<EjercicioBancoRepository>;
  const adaptador = new PlanificacionRegistroAdapter(
    rutinas,
    new EjercicioBancoQueryService(ejerciciosBanco),
  );

  beforeEach(() => {
    jest.resetAllMocks();
    rutinas.buscarPublicadasPorAlumno.mockResolvedValue([
      publicada(2, '2026-12-19', 3, []),
      publicada(3, '2026-11-07', 3, [
        DiaEntrenamiento.reconstituir({
          id: 6,
          nombre: 'Anterior',
          orden: 1,
          eliminado: false,
          ejercicios: [],
        }),
      ]),
      publicada(1, INICIO, 3, [dia]),
    ]);
    ejerciciosBanco.obtenerPorIds.mockResolvedValue([
      new EjercicioBanco(9, 'Prensa', 'Piernas'),
      new EjercicioBanco(8, 'Sentadilla', 'Piernas'),
    ]);
  });

  it('consulta la semana de la fecha retroactiva y conserva el orden de ejercicios activos y series', async () => {
    await expect(
      adaptador.consultarDia(ALUMNO_ID, DIA_ID, '2026-12-04', HOY),
    ).resolves.toEqual({
      estado: 'DISPONIBLE',
      nombreDia: 'Pierna',
      ejercicios: [
        {
          ejercicioRutinaId: 31,
          ejercicio: { id: 8, nombre: 'Sentadilla' },
          plan: {
            semana: 1,
            rir: 0,
            series: [
              { numero: 1, repeticiones: 10 },
              { numero: 2, repeticiones: 8 },
            ],
          },
        },
        {
          ejercicioRutinaId: 32,
          ejercicio: { id: 9, nombre: 'Prensa' },
          plan: { semana: 1, rir: 0, series: [] },
        },
      ],
    });
    expect(rutinas.buscarPublicadasPorAlumno).toHaveBeenCalledWith(ALUMNO_ID);
    expect(ejerciciosBanco.obtenerPorIds).toHaveBeenCalledTimes(1);
    expect(ejerciciosBanco.obtenerPorIds).toHaveBeenCalledWith([8, 9]);
  });

  it.each<[string, number, number | null, number[]]>([
    [INICIO, 1, 0, [10, 8]],
    ['2026-12-04', 1, 0, [10, 8]],
    ['2026-12-05', 2, 2, [6]],
    ['2026-12-11', 2, 2, [6]],
    [HOY, 3, null, []],
  ])(
    'asigna %s a la semana %s con RIR %s',
    async (fecha, semana, rir, repeticionesEsperadas) => {
      const resultado = await adaptador.consultarDia(
        ALUMNO_ID,
        DIA_ID,
        fecha,
        HOY,
      );
      expect(resultado.estado).toBe('DISPONIBLE');
      if (resultado.estado === 'DISPONIBLE') {
        expect(resultado.ejercicios.map(({ plan }) => plan)).toEqual([
          {
            semana,
            rir,
            series: repeticionesEsperadas.map((repeticiones, indice) => ({
              numero: indice + 1,
              repeticiones,
            })),
          },
          { semana, rir, series: [] },
        ]);
      }
    },
  );

  it.each([6, 99])(
    'rechaza el día de entrenamiento %s ajeno a la rutina vigente',
    async (diaId) => {
      await expect(
        adaptador.consultarDia(ALUMNO_ID, diaId, INICIO, HOY),
      ).resolves.toEqual({
        estado: 'DIA_AJENO_A_RUTINA_VIGENTE',
      });
      expect(ejerciciosBanco.obtenerPorIds).not.toHaveBeenCalled();
    },
  );

  it('rechaza la apertura cuando solo quedan una rutina finalizada y una futura', async () => {
    await expect(
      adaptador.consultarDia(ALUMNO_ID, DIA_ID, INICIO, '2026-11-27'),
    ).resolves.toEqual({
      estado: 'DIA_AJENO_A_RUTINA_VIGENTE',
    });
    expect(ejerciciosBanco.obtenerPorIds).not.toHaveBeenCalled();
  });

  it('distingue un día de entrenamiento eliminado de la rutina vigente', async () => {
    rutinas.buscarPublicadasPorAlumno.mockResolvedValue([
      publicada(1, INICIO, 3, [dia.comoEliminado()]),
    ]);

    await expect(
      adaptador.consultarDia(ALUMNO_ID, DIA_ID, HOY, HOY),
    ).resolves.toEqual({
      estado: 'DIA_ELIMINADO',
    });
    expect(ejerciciosBanco.obtenerPorIds).not.toHaveBeenCalled();
  });

  it.each(['2026-11-27', '2026-12-13'])(
    'rechaza la fecha fuera del intervalo %s',
    async (fecha) => {
      await expect(
        adaptador.consultarDia(ALUMNO_ID, DIA_ID, fecha, HOY),
      ).resolves.toEqual({
        estado: 'FECHA_FUERA_DE_PERIODO',
      });
      expect(ejerciciosBanco.obtenerPorIds).not.toHaveBeenCalled();
    },
  );

  it('informa un ejercicio referenciado que falta en Banco', async () => {
    ejerciciosBanco.obtenerPorIds.mockResolvedValue([]);

    await expect(
      adaptador.consultarDia(ALUMNO_ID, DIA_ID, HOY, HOY),
    ).rejects.toThrow('Falta en el banco el ejercicio 8.');
  });
});
