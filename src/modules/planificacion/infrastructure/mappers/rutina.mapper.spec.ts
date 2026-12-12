import { Rutina } from '../../domain/rutina';
import { DiaEntrenamiento as DiaEntrenamientoEntity } from '../entities/dia-entrenamiento.entity';
import { EjercicioRutina as EjercicioRutinaEntity } from '../entities/ejercicio-rutina.entity';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { SemanaRutina as SemanaRutinaEntity } from '../entities/semana-rutina.entity';
import { SeriePlanificada as SeriePlanificadaEntity } from '../entities/serie-planificada.entity';
import { RutinaMapper } from './rutina.mapper';

const crearEjercicio = (datos: Partial<EjercicioRutinaEntity>) =>
  Object.assign(new EjercicioRutinaEntity(), {
    ejercicioBancoId: 8,
    orden: 1,
    descansoSegundos: 90,
    indicaciones: 'Bajar lento',
    eliminado: false,
    series: [],
    ...datos,
  });

const crearSerie = (datos: Partial<SeriePlanificadaEntity>) =>
  Object.assign(new SeriePlanificadaEntity(), {
    semana: 1,
    numero: 1,
    repeticiones: 10,
    ...datos,
  });

const crearSemana = (datos: Partial<SemanaRutinaEntity>) =>
  Object.assign(new SemanaRutinaEntity(), { numero: 1, rir: 2, ...datos });

const crearDia = (datos: Partial<DiaEntrenamientoEntity>) =>
  Object.assign(new DiaEntrenamientoEntity(), {
    nombre: 'Día Pierna',
    orden: 1,
    eliminado: false,
    ejercicios: [],
    ...datos,
  });

describe('RutinaMapper', () => {
  it('US-05: convierte un borrador nuevo en entidad, sin id ni fechas', () => {
    const entidad = RutinaMapper.aEntidad(
      Rutina.crearBorrador({
        alumnoId: 3,
        nombre: 'Hipertrofia 1',
        descripcion: '   ',
        duracionSemanas: 4,
      }),
    );

    expect(entidad).toBeInstanceOf(RutinaEntity);
    expect(entidad.id).toBeUndefined();
    expect(entidad).toMatchObject({
      alumnoId: 3,
      nombre: 'Hipertrofia 1',
      descripcion: null,
      fechaInicio: null,
      fechaInicioFijada: false,
      duracionSemanas: 4,
      estadoPublicacion: 'BORRADOR',
      dias: [],
      semanas: [],
    });
  });

  it('US-05: conserva todos los datos al pasar a dominio y volver', () => {
    const entidad = Object.assign(new RutinaEntity(), {
      id: 12,
      alumnoId: 3,
      nombre: 'Hipertrofia 1',
      descripcion: 'opcional',
      fechaInicio: '2026-12-01',
      fechaInicioFijada: true,
      duracionSemanas: 4,
      estadoPublicacion: 'PUBLICADA',
      dias: [
        crearDia({
          id: 5,
          ejercicios: [
            crearEjercicio({
              id: 31,
              series: [
                crearSerie({ id: 71, semana: 1, numero: 1, repeticiones: 12 }),
                crearSerie({ id: 72, semana: 1, numero: 2, repeticiones: 10 }),
                crearSerie({ id: 73, semana: 2, numero: 1, repeticiones: 8 }),
              ],
            }),
            crearEjercicio({
              id: 32,
              descansoSegundos: null,
              indicaciones: null,
              eliminado: true,
            }),
          ],
        }),
        crearDia({ id: 6, eliminado: true }),
      ],
      semanas: [
        crearSemana({ id: 91, numero: 1, rir: 2 }),
        crearSemana({ id: 92, numero: 3, rir: null }),
      ],
    });

    const rutina = RutinaMapper.aDominio(entidad);

    expect(rutina).toBeInstanceOf(Rutina);
    expect(rutina.id).toBe(12);
    expect(RutinaMapper.aEntidad(rutina)).toEqual(entidad);
  });

  it('US-06: no asigna id a los días y ejercicios nuevos', () => {
    const rutina = RutinaMapper.aDominio(
      Object.assign(new RutinaEntity(), {
        id: 12,
        alumnoId: 3,
        nombre: 'Hipertrofia 1',
        descripcion: null,
        fechaInicio: null,
        fechaInicioFijada: false,
        duracionSemanas: 4,
        estadoPublicacion: 'BORRADOR',
        dias: [crearDia({ id: 5 })],
        semanas: [],
      }),
    );
    rutina.agregarDia('Día Pecho', '2026-12-10');
    rutina.agregarEjercicio(5, { ejercicioBancoId: 8 }, '2026-12-10');

    const { dias } = RutinaMapper.aEntidad(rutina);

    expect(dias.map(({ id }) => id)).toEqual([5, undefined]);
    expect(dias[0].ejercicios.map(({ id }) => id)).toEqual([undefined]);
  });

  it('US-07: pasa series y RIR a dominio con sus ids', () => {
    const rutina = RutinaMapper.aDominio(
      Object.assign(new RutinaEntity(), {
        id: 12,
        alumnoId: 3,
        nombre: 'Hipertrofia 1',
        descripcion: null,
        fechaInicio: null,
        fechaInicioFijada: false,
        duracionSemanas: 4,
        estadoPublicacion: 'BORRADOR',
        dias: [
          crearDia({
            id: 5,
            ejercicios: [
              crearEjercicio({
                id: 31,
                series: [
                  crearSerie({ id: 72, numero: 2, repeticiones: 10 }),
                  crearSerie({ id: 71, numero: 1, repeticiones: 12 }),
                ],
              }),
            ],
          }),
        ],
        semanas: [crearSemana({ id: 91, numero: 1, rir: 0 })],
      }),
    );

    const [ejercicio] = rutina.dias[0].ejercicios;
    expect(ejercicio.seriesDeSemana(1)).toEqual([
      { numero: 1, repeticiones: 12 },
      { numero: 2, repeticiones: 10 },
    ]);
    expect(ejercicio.series.map(({ id }) => id)).toEqual([72, 71]);
    expect(rutina.rirDeSemana(1)).toBe(0);
    expect(rutina.semanas.map(({ id }) => id)).toEqual([91]);
  });

  it('US-07: no asigna id a las series y semanas nuevas', () => {
    const rutina = RutinaMapper.aDominio(
      Object.assign(new RutinaEntity(), {
        id: 12,
        alumnoId: 3,
        nombre: 'Hipertrofia 1',
        descripcion: null,
        fechaInicio: null,
        fechaInicioFijada: false,
        duracionSemanas: 4,
        estadoPublicacion: 'BORRADOR',
        dias: [
          crearDia({
            id: 5,
            ejercicios: [
              crearEjercicio({ id: 31, series: [crearSerie({ id: 71 })] }),
            ],
          }),
        ],
        semanas: [],
      }),
    );
    rutina.configurarSeries(31, 1, [12, 10], '2026-12-11');
    rutina.configurarRir(2, 1, '2026-12-11');

    const entidad = RutinaMapper.aEntidad(rutina);

    expect(
      entidad.dias[0].ejercicios[0].series.map(({ id, numero }) => [
        id,
        numero,
      ]),
    ).toEqual([
      [71, 1],
      [undefined, 2],
    ]);
    expect(entidad.semanas.map(({ id, numero }) => [id, numero])).toEqual([
      [undefined, 2],
    ]);
  });
});
