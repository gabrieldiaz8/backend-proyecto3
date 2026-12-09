import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import { RegistroEjercicioEntity } from '../entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from '../entities/serie-realizada.entity';
import { RegistroEntrenamientoMapper } from './registro-entrenamiento.mapper';

const FECHA = '2024-02-29';

function crearPlan() {
  return { semana: 3, rir: null, series: [{ numero: 1, repeticiones: 10 }] };
}

function registroGuardado(): RegistroEntrenamientoEntity {
  const series = [
    { id: 4, numero: 5, peso: null, repeticiones: 8 },
    { id: 2, numero: 1, peso: 72.35, repeticiones: 10 },
    { id: 3, numero: 3, peso: 0, repeticiones: null },
  ].map((datos) => Object.assign(new SerieRealizadaEntity(), datos));
  const ejercicios = [
    {
      id: 12,
      ejercicioRutinaId: 7,
      ejercicioBancoId: 3,
      plan: null,
      observacion: null,
      series: [],
    },
    {
      id: 10,
      ejercicioRutinaId: 90,
      ejercicioBancoId: 15,
      plan: crearPlan(),
      observacion: 'Última serie sin peso',
      series,
    },
  ].map((datos) => Object.assign(new RegistroEjercicioEntity(), datos));

  return Object.assign(new RegistroEntrenamientoEntity(), {
    id: 25,
    alumnoId: 14,
    diaId: 9,
    fecha: FECHA,
    observacionGeneral: 'Entrenamiento por la mañana',
    ejercicios,
  });
}

describe(RegistroEntrenamientoMapper, () => {
  it('convierte un registro nuevo con referencias y sin generar series desde el plan', () => {
    const registro = RegistroEntrenamiento.crear(
      {
        alumnoId: 14,
        diaId: 9,
        fecha: FECHA,
        ejercicios: [
          { ejercicioRutinaId: 90, ejercicioBancoId: 15, plan: crearPlan() },
        ],
      },
      FECHA,
    );
    const entidad = RegistroEntrenamientoMapper.aPersistencia(registro);
    const [ejercicio] = entidad.ejercicios;

    expect(entidad).toBeInstanceOf(RegistroEntrenamientoEntity);
    expect(entidad).toMatchObject({
      alumnoId: 14,
      diaId: 9,
      fecha: FECHA,
      observacionGeneral: null,
    });
    expect(entidad.id).toBeUndefined();
    expect(ejercicio).toBeInstanceOf(RegistroEjercicioEntity);
    expect(ejercicio.id).toBeUndefined();
    expect(ejercicio.registro).toBe(entidad);
    expect(ejercicio).toMatchObject({
      observacion: null,
      plan: crearPlan(),
      series: [],
    });
  });

  it('reconstituye datos históricos y ordena las colecciones sin mutar la entrada', () => {
    const entidad = registroGuardado();
    const registro = RegistroEntrenamientoMapper.aDominio(entidad);
    const [historico, ejercicioSinPlan] = registro.ejercicios;

    expect(registro).toMatchObject({
      id: 25,
      alumnoId: 14,
      diaId: 9,
      fecha: { valor: FECHA },
      observacionGeneral: 'Entrenamiento por la mañana',
    });
    expect(historico).toEqual({
      ejercicioRutinaId: 90,
      ejercicioBancoId: 15,
      plan: crearPlan(),
      observacion: 'Última serie sin peso',
      series: [
        { numero: 1, peso: { valor: 72.35 }, repeticiones: { valor: 10 } },
        { numero: 3, peso: { valor: 0 }, repeticiones: null },
        { numero: 5, peso: null, repeticiones: { valor: 8 } },
      ],
    });
    expect(ejercicioSinPlan).toEqual({
      ejercicioRutinaId: 7,
      ejercicioBancoId: 3,
      plan: null,
      observacion: null,
      series: [],
    });
    expect(entidad).toEqual(registroGuardado());
    expect(historico.plan).not.toBe(entidad.ejercicios[1].plan);
  });

  it('conserva los datos en la ida y vuelta y preserva solo la identidad del agregado', () => {
    const registro = RegistroEntrenamientoMapper.aDominio(registroGuardado());
    const entidad = RegistroEntrenamientoMapper.aPersistencia(registro);
    const [ejercicio, ejercicioSinPlan] = entidad.ejercicios;

    expect(entidad.id).toBe(25);
    expect(entidad.fecha).toBe(FECHA);
    expect(ejercicio.plan).toEqual(crearPlan());
    expect(ejercicioSinPlan.plan).toBeNull();
    expect(entidad.ejercicios.every(({ id }) => id === undefined)).toBe(true);
    expect(ejercicio.series).toMatchObject([
      { numero: 1, peso: 72.35, repeticiones: 10 },
      { numero: 3, peso: 0, repeticiones: null },
      { numero: 5, peso: null, repeticiones: 8 },
    ]);
    for (const serie of ejercicio.series) {
      expect(serie).toBeInstanceOf(SerieRealizadaEntity);
      expect(serie.id).toBeUndefined();
      expect(serie.ejercicio).toBe(ejercicio);
    }

    ejercicio.id = 10;
    ejercicioSinPlan.id = 12;
    expect(RegistroEntrenamientoMapper.aDominio(entidad)).toEqual(registro);
  });

  it('mantiene el plan de dominio aislado del objeto que se guardará', () => {
    const registro = RegistroEntrenamientoMapper.aDominio(registroGuardado());
    const { plan } =
      RegistroEntrenamientoMapper.aPersistencia(registro).ejercicios[0];

    const planDeDominio = registro.ejercicios[0].plan;
    expect(plan).not.toBe(planDeDominio);
    expect(plan?.series).not.toBe(planDeDominio?.series);
    expect(plan?.series[0]).not.toBe(planDeDominio?.series[0]);
    Object.assign(plan!.series[0], { repeticiones: 99 });
    expect(registro.ejercicios[0].plan).toEqual(crearPlan());
  });

  it('omite las series completamente vacías', () => {
    const entidad = registroGuardado();
    entidad.ejercicios[1].series.push(
      Object.assign(new SerieRealizadaEntity(), {
        numero: 6,
        peso: null,
        repeticiones: null,
      }),
    );
    const registro = RegistroEntrenamientoMapper.aDominio(entidad);

    expect(
      RegistroEntrenamientoMapper.aPersistencia(
        registro,
      ).ejercicios[0].series.map(({ numero }) => numero),
    ).toEqual([1, 3, 5]);
  });

  it('distingue ejercicios sin cargar de una colección vacía', () => {
    expect(() =>
      RegistroEntrenamientoMapper.aDominio(new RegistroEntrenamientoEntity()),
    ).toThrow('La relación ejercicios del registro debe estar cargada.');
    const entidad = registroGuardado();
    entidad.ejercicios = [];
    expect(RegistroEntrenamientoMapper.aDominio(entidad).ejercicios).toEqual(
      [],
    );
  });

  it('falla si las series de un ejercicio no están cargadas', () => {
    const entidad = registroGuardado();
    entidad.ejercicios[1] = Object.assign(new RegistroEjercicioEntity(), {
      id: 10,
    });

    expect(() => RegistroEntrenamientoMapper.aDominio(entidad)).toThrow(
      'La relación series del ejercicio registrado 10 debe estar cargada.',
    );
  });
});
