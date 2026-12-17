import { RelojFijo } from '../../../common/domain/reloj';
import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import type { RegistroEntrenamientoRepository } from '../../domain/registro-entrenamiento.repository';
import { SerieRealizada } from '../../domain/serie-realizada';
import { AbrirRegistroUseCase } from './abrir-registro.use-case';
import type {
  PlanificacionParaRegistro,
  PlanificacionRegistroPort,
} from '../ports/planificacion-registro.port';
import type { UltimaCargaPort } from '../ports/ultima-carga.port';

const ALUMNO = { rol: 'ALUMNO', alumnoId: 3 } as const;
const HOY = '2026-12-12';
const SOLICITUD = { diaId: 5, fecha: '2026-12-04' };
const PLAN = { semana: 2, rir: 0, series: [{ numero: 1, repeticiones: 10 }] };
const EJERCICIO = {
  ejercicioRutinaId: 31,
  ejercicio: { id: 8, nombre: 'Sentadilla' },
  plan: PLAN,
};
const DIA = {
  estado: 'DISPONIBLE',
  nombreDia: 'Pierna',
  ejercicios: [EJERCICIO],
} satisfies PlanificacionParaRegistro;
const CARGA = {
  fecha: '2026-11-27',
  series: [{ numero: 1, peso: 55, repeticiones: null }],
};

describe(AbrirRegistroUseCase.name, () => {
  const registros = {
    buscarPorAlumnoDiaYFecha: jest.fn(),
    guardar: jest.fn(),
  } satisfies jest.Mocked<RegistroEntrenamientoRepository>;
  const planificacion = {
    consultarDia: jest.fn(),
  } satisfies jest.Mocked<PlanificacionRegistroPort>;
  const ultimaCarga = {
    buscarAnterior: jest.fn(),
  } satisfies jest.Mocked<UltimaCargaPort>;
  const caso = new AbrirRegistroUseCase(
    registros,
    planificacion,
    ultimaCarga,
    new RelojFijo(HOY),
  );

  beforeEach(() => {
    jest.resetAllMocks();
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(null);
    planificacion.consultarDia.mockResolvedValue(DIA);
    ultimaCarga.buscarAnterior.mockResolvedValue(CARGA);
  });

  afterEach(() => expect(registros.guardar).not.toHaveBeenCalled());

  it('abre una estructura vacía con el plan de la fecha y la última carga', async () => {
    await expect(caso.ejecutar(ALUMNO, SOLICITUD)).resolves.toEqual({
      registroId: null,
      dia: { id: 5, nombre: 'Pierna' },
      fecha: SOLICITUD.fecha,
      observacionGeneral: null,
      ejercicios: [
        { ...EJERCICIO, ultimaCarga: CARGA, observacion: null, series: [] },
      ],
    });

    expect(planificacion.consultarDia).toHaveBeenCalledWith(
      3,
      5,
      SOLICITUD.fecha,
      HOY,
    );
    expect(registros.buscarPorAlumnoDiaYFecha).toHaveBeenCalledWith(
      3,
      5,
      SOLICITUD.fecha,
    );
    expect(ultimaCarga.buscarAnterior).toHaveBeenCalledWith(
      3,
      8,
      SOLICITUD.fecha,
    );
  });

  it('abre lo guardado y conserva el plan histórico y el historial de ejercicios quitados', async () => {
    const planHistorico = { semana: 2, rir: null, series: [] };
    const series = [SerieRealizada.crear({ numero: 2, peso: 0 })];
    const registro = RegistroEntrenamiento.reconstituir({
      id: 82,
      alumnoId: 3,
      ...SOLICITUD,
      observacionGeneral: 'Entrenamiento liviano',
      ejercicios: [
        {
          ejercicioRutinaId: 31,
          ejercicioBancoId: 8,
          plan: planHistorico,
          series,
          observacion: 'Molestia',
        },
        {
          ejercicioRutinaId: 32,
          ejercicioBancoId: 9,
          plan: PLAN,
          series,
          observacion: null,
        },
        {
          ejercicioRutinaId: 34,
          ejercicioBancoId: 11,
          plan: null,
          series,
          observacion: null,
        },
      ],
    });
    const nuevo = {
      ...EJERCICIO,
      ejercicioRutinaId: 33,
      ejercicio: { id: 10, nombre: 'Prensa' },
    };
    const incorporado = {
      ...EJERCICIO,
      ejercicioRutinaId: 34,
      ejercicio: { id: 11, nombre: 'Estocadas' },
    };
    planificacion.consultarDia.mockResolvedValue({
      ...DIA,
      ejercicios: [EJERCICIO, nuevo, incorporado],
    });
    ultimaCarga.buscarAnterior.mockResolvedValue(null);
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue({
      registro: Object.assign(registro, { id: 82 }),
      version: 1,
    });
    const historial = registro.ejercicios;

    const respuesta = await caso.ejecutar(ALUMNO, SOLICITUD);

    expect(respuesta).toMatchObject({
      registroId: 82,
      observacionGeneral: 'Entrenamiento liviano',
    });
    expect(respuesta.ejercicios).toEqual([
      {
        ...EJERCICIO,
        plan: planHistorico,
        ultimaCarga: null,
        observacion: 'Molestia',
        series: [{ numero: 2, peso: 0, repeticiones: null }],
      },
      {
        ...nuevo,
        plan: null,
        ultimaCarga: null,
        observacion: null,
        series: [],
      },
      {
        ...incorporado,
        plan: null,
        ultimaCarga: null,
        observacion: null,
        series: [{ numero: 2, peso: 0, repeticiones: null }],
      },
    ]);
    expect(registro.ejercicios).toEqual(historial);
    expect(ultimaCarga.buscarAnterior).not.toHaveBeenCalledWith(
      3,
      9,
      SOLICITUD.fecha,
    );
  });

  it.each([
    ['2026-12-13', 'No se puede registrar un entrenamiento con fecha futura.'],
    ['2026-11-31', 'Revisá los datos enviados.'],
    ['04/12/2026', 'Revisá los datos enviados.'],
  ])(
    'rechaza la fecha %s antes de consultar Planificación',
    async (fecha, message) => {
      await expect(
        caso.ejecutar(ALUMNO, { ...SOLICITUD, fecha }),
      ).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message,
      });
      expect(planificacion.consultarDia).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['DIA_AJENO_A_RUTINA_VIGENTE', 'El día no pertenece a tu rutina vigente.'],
    ['DIA_ELIMINADO', 'El día ya no forma parte de tu rutina.'],
    [
      'FECHA_FUERA_DE_PERIODO',
      'La fecha no corresponde al período de tu rutina.',
    ],
  ] as const)(
    'rechaza la apertura cuando Planificación informa %s',
    async (estado, message) => {
      planificacion.consultarDia.mockResolvedValue({ estado });

      await expect(caso.ejecutar(ALUMNO, SOLICITUD)).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message,
      });
      expect(registros.buscarPorAlumnoDiaYFecha).not.toHaveBeenCalled();
      expect(ultimaCarga.buscarAnterior).not.toHaveBeenCalled();
    },
  );

  it('rechaza un día de entrenamiento con id inválido', async () => {
    await expect(
      caso.ejecutar(ALUMNO, { ...SOLICITUD, diaId: 0 }),
    ).rejects.toMatchObject({
      tipo: 'VALIDACION',
    });
    expect(planificacion.consultarDia).not.toHaveBeenCalled();
  });

  it.each([{ rol: 'ENTRENADOR', alumnoId: 3 }, { rol: 'ALUMNO' }] as const)(
    'requiere una identidad autenticada de alumno (%j)',
    async (usuario) => {
      await expect(caso.ejecutar(usuario, SOLICITUD)).rejects.toMatchObject({
        tipo: 'SIN_PERMISO',
      });
      expect(planificacion.consultarDia).not.toHaveBeenCalled();
    },
  );
});
