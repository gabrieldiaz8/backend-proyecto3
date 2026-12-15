import { RelojFijo } from '../../../common/domain/reloj';
import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import {
  ConflictoVersionRegistroEntrenamiento,
  RegistroEntrenamientoRepository,
} from '../../domain/registro-entrenamiento.repository';
import { SerieRealizada } from '../../domain/serie-realizada';
import type { GuardarRegistroDto } from '../dto/guardar-registro.dto';
import { GuardarRegistroUseCase } from './guardar-registro.use-case';
import type {
  PlanificacionParaRegistro,
  PlanificacionRegistroPort,
} from '../ports/planificacion-registro.port';

const ALUMNO = { rol: 'ALUMNO', alumnoId: 3 } as const;
const FECHA = '2026-12-04';
const HOY = '2026-12-12';
const CLAVE = { diaId: 5, fecha: FECHA };
const SOLICITUD: GuardarRegistroDto = { ...CLAVE, ejercicios: [] };
const PLAN = { semana: 2, rir: 0, series: [{ numero: 1, repeticiones: 10 }] };
const DIA = {
  estado: 'DISPONIBLE',
  nombreDia: 'Pierna',
  ejercicios: [31, 32, 33].map((id) => ({
    ejercicioRutinaId: id,
    ejercicio: { id: id + 100, nombre: 'Ejercicio' },
    plan: PLAN,
  })),
} satisfies PlanificacionParaRegistro;

const HISTORIAL = [31, 32, 34].map((id) => ({
  ejercicioRutinaId: id,
  ejercicioBancoId: id + 100,
  plan: { semana: 2, rir: 3, series: [] },
  observacion: 'Observación previa',
  series: [
    SerieRealizada.crear({ numero: 1, peso: 50 }),
    SerieRealizada.crear({ numero: 2, repeticiones: 8 }),
  ],
}));

function registroPrevio() {
  return {
    registro: Object.assign(
      RegistroEntrenamiento.reconstituir({
        id: 90,
        alumnoId: 3,
        ...CLAVE,
        observacionGeneral: 'Observación general previa',
        ejercicios: HISTORIAL,
      }),
      { id: 90 },
    ),
    version: 7,
  };
}

describe(GuardarRegistroUseCase.name, () => {
  const registros = {
    buscarPorAlumnoDiaYFecha: jest.fn(),
    guardar: jest.fn<
      ReturnType<RegistroEntrenamientoRepository['guardar']>,
      Parameters<RegistroEntrenamientoRepository['guardar']>
    >(),
  } satisfies jest.Mocked<RegistroEntrenamientoRepository>;
  const planificacion = {
    consultarDia: jest.fn(),
  } satisfies jest.Mocked<PlanificacionRegistroPort>;
  const caso = new GuardarRegistroUseCase(
    registros,
    planificacion,
    new RelojFijo(HOY),
  );

  beforeEach(() => {
    jest.resetAllMocks();
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(null);
    registros.guardar.mockImplementation((registro, version) =>
      Promise.resolve({
        registro: RegistroEntrenamiento.reconstituir({
          ...CLAVE,
          id: registro.id ?? 90,
          alumnoId: registro.alumnoId,
          observacionGeneral: registro.observacionGeneral,
          ejercicios: registro.ejercicios,
        }) as RegistroEntrenamiento & { id: number },
        version: (version ?? 0) + 1,
      }),
    );
    planificacion.consultarDia.mockResolvedValue(DIA);
  });

  it('crea con el plan de la fecha para todos los activos y guarda observaciones y series con datos', async () => {
    const solicitud = {
      ...SOLICITUD,
      alumnoId: 999,
      observacionGeneral: 'General',
      ejercicios: [
        {
          ejercicioRutinaId: 31,
          observacion: 'Particular',
          series: [
            { numero: 1, peso: 0 },
            { numero: 2, repeticiones: 8 },
            { numero: 3 },
          ],
        },
      ],
    };
    await expect(caso.ejecutar(ALUMNO, solicitud)).resolves.toEqual({
      registroId: 90,
      creado: true,
      ejerciciosOmitidos: [],
    });
    expect(planificacion.consultarDia).toHaveBeenCalledWith(3, 5, FECHA, HOY);
    expect(registros.buscarPorAlumnoDiaYFecha).toHaveBeenCalledWith(
      3,
      5,
      FECHA,
    );
    expect(registros.guardar).toHaveBeenCalledTimes(1);
    const [registro, version] = registros.guardar.mock.calls[0];
    expect(version).toBeUndefined();
    expect(registro).toMatchObject({
      id: null,
      alumnoId: 3,
      observacionGeneral: 'General',
    });
    expect(registro.ejercicios).toEqual(
      DIA.ejercicios.map(({ ejercicioRutinaId, ejercicio, plan }, indice) => ({
        ejercicioRutinaId,
        ejercicioBancoId: ejercicio.id,
        plan,
        observacion: indice === 0 ? 'Particular' : null,
        series:
          indice === 0
            ? [
                SerieRealizada.crear({ numero: 1, peso: 0 }),
                SerieRealizada.crear({ numero: 2, repeticiones: 8 }),
              ]
            : [],
      })),
    );
  });

  it('corrige con la versión leída, incorpora nuevos sin plan y omite quitados sin perder historial', async () => {
    const previo = registroPrevio();
    const planHistorico = previo.registro.ejercicios[0].plan;
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(previo);
    await expect(
      caso.ejecutar(ALUMNO, {
        ...SOLICITUD,
        observacionGeneral: null,
        ejercicios: [
          {
            ejercicioRutinaId: 31,
            observacion: 'Corregida',
            series: [{ numero: 1, peso: 42 }],
          },
          { ejercicioRutinaId: 33, series: [{ numero: 1, peso: 20 }] },
          { ejercicioRutinaId: 34, observacion: null, series: [] },
        ],
      }),
    ).resolves.toEqual({
      registroId: 90,
      creado: false,
      ejerciciosOmitidos: [34],
    });
    expect(registros.guardar).toHaveBeenCalledWith(previo.registro, 7);
    expect(previo.registro.observacionGeneral).toBeNull();
    expect(previo.registro.ejercicios).toEqual([
      {
        ...HISTORIAL[0],
        observacion: 'Corregida',
        series: [SerieRealizada.crear({ numero: 1, peso: 42 })],
      },
      HISTORIAL[1],
      HISTORIAL[2],
      {
        ejercicioRutinaId: 33,
        ejercicioBancoId: 133,
        plan: null,
        observacion: null,
        series: [SerieRealizada.crear({ numero: 1, peso: 20 })],
      },
    ]);
    expect(previo.registro.ejercicios[0].plan).toBe(planHistorico);
  });

  it('distingue omisión, texto vacío y borrado explícito', async () => {
    const previo = registroPrevio();
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(previo);
    await caso.ejecutar(ALUMNO, {
      ...SOLICITUD,
      observacionGeneral: '',
      ejercicios: [
        { ejercicioRutinaId: 31, observacion: null, series: [] },
        { ejercicioRutinaId: 32, series: [] },
      ],
    });
    expect(previo.registro.observacionGeneral).toBe(
      'Observación general previa',
    );
    expect(previo.registro.ejercicios[0].observacion).toBeNull();
    expect(previo.registro.ejercicios[1].observacion).toBe(
      'Observación previa',
    );
  });

  it.each([
    { ejercicios: null },
    { ejercicios: [null] },
    { ejercicios: [{ ejercicioRutinaId: 0, series: [] }] },
    { ejercicios: [{ ejercicioRutinaId: 31, series: null }] },
    { ejercicios: [{ ejercicioRutinaId: 31, series: [null] }] },
    { ejercicios: [{ ejercicioRutinaId: 31, observacion: false, series: [] }] },
    {
      ejercicios: [
        { ejercicioRutinaId: 31, series: [] },
        { ejercicioRutinaId: 31, series: [] },
      ],
    },
    { observacionGeneral: 123 },
    { diaId: 0 },
    { fecha: '2026-11-31' },
    { fecha: '2026-12-13' },
  ])(
    'rechaza una solicitud inválida antes de consultar Planificación: %j',
    async (cambios) => {
      await expect(
        caso.ejecutar(ALUMNO, {
          ...SOLICITUD,
          ...cambios,
        } as GuardarRegistroDto),
      ).rejects.toMatchObject({
        tipo: 'VALIDACION',
      });
      expect(planificacion.consultarDia).not.toHaveBeenCalled();
      expect(registros.guardar).not.toHaveBeenCalled();
    },
  );

  it.each([
    { numero: 1, peso: -1 },
    { numero: 1, repeticiones: 0 },
    { numero: 0 },
  ])('propaga validaciones del dominio sin guardar: %j', async (serie) => {
    await expect(
      caso.ejecutar(ALUMNO, {
        ...SOLICITUD,
        ejercicios: [{ ejercicioRutinaId: 31, series: [serie] }],
      }),
    ).rejects.toMatchObject({ tipo: 'VALIDACION' });
    expect(registros.guardar).not.toHaveBeenCalled();
  });

  it.each([
    ['DIA_AJENO_A_RUTINA_VIGENTE', 'El día no pertenece a tu rutina vigente.'],
    ['DIA_ELIMINADO', 'El día ya no forma parte de tu rutina.'],
    [
      'FECHA_FUERA_DE_PERIODO',
      'La fecha no corresponde al período de tu rutina.',
    ],
  ] as const)(
    'rechaza el estado %s sin buscar ni guardar registros',
    async (estado, message) => {
      planificacion.consultarDia.mockResolvedValue({ estado });
      await expect(caso.ejecutar(ALUMNO, SOLICITUD)).rejects.toMatchObject({
        tipo: 'VALIDACION',
        message,
      });
      expect(registros.buscarPorAlumnoDiaYFecha).not.toHaveBeenCalled();
      expect(registros.guardar).not.toHaveBeenCalled();
    },
  );

  it.each([
    { rol: 'ENTRENADOR', alumnoId: 3 },
    { rol: 'ALUMNO' },
    { rol: 'ALUMNO', alumnoId: 0 },
  ] as const)('rechaza un usuario sin permiso: %j', async (usuario) => {
    await expect(caso.ejecutar(usuario, SOLICITUD)).rejects.toMatchObject({
      tipo: 'SIN_PERMISO',
    });
    expect(planificacion.consultarDia).not.toHaveBeenCalled();
    expect(registros.guardar).not.toHaveBeenCalled();
  });

  it.each([
    [
      'corrección concurrente',
      registroPrevio(),
      new ConflictoVersionRegistroEntrenamiento(90, 7),
    ],
    [
      'creación concurrente',
      null,
      Object.assign(new Error('Clave única'), { code: '23505' }),
    ],
  ] as const)(
    'propaga el error de %s sin reintentar',
    async (_, previo, error) => {
      registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(previo);
      registros.guardar.mockRejectedValue(error);
      await expect(caso.ejecutar(ALUMNO, SOLICITUD)).rejects.toBe(error);
      expect(registros.guardar).toHaveBeenCalledTimes(1);
    },
  );

  it('corrige el mismo registro cuando un envío repetido ya lo encuentra persistido', async () => {
    expect(await caso.ejecutar(ALUMNO, SOLICITUD)).toMatchObject({
      registroId: 90,
      creado: true,
    });
    const resultado = registros.guardar.mock.results[0];
    if (resultado?.type !== 'return') {
      throw new Error('Se esperaba que el repositorio devolviera un registro.');
    }
    const persistido = await resultado.value;
    registros.buscarPorAlumnoDiaYFecha.mockResolvedValue(persistido);
    expect(await caso.ejecutar(ALUMNO, SOLICITUD)).toMatchObject({
      registroId: 90,
      creado: false,
    });
    expect(registros.guardar).toHaveBeenNthCalledWith(
      2,
      persistido.registro,
      persistido.version,
    );
  });
});
