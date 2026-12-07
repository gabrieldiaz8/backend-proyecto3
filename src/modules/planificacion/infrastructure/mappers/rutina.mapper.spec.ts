import { Rutina } from '../../domain/rutina';
import { DiaEntrenamiento as DiaEntrenamientoEntity } from '../entities/dia-entrenamiento.entity';
import { EjercicioRutina as EjercicioRutinaEntity } from '../entities/ejercicio-rutina.entity';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { RutinaMapper } from './rutina.mapper';

const crearEjercicio = (datos: Partial<EjercicioRutinaEntity>) =>
  Object.assign(new EjercicioRutinaEntity(), {
    ejercicioBancoId: 8,
    orden: 1,
    descansoSegundos: 90,
    indicaciones: 'Bajar lento',
    eliminado: false,
    ...datos,
  });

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
            crearEjercicio({ id: 31 }),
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
      }),
    );
    rutina.agregarDia('Día Pecho', '2026-12-10');
    rutina.agregarEjercicio(5, { ejercicioBancoId: 8 }, '2026-12-10');

    const { dias } = RutinaMapper.aEntidad(rutina);

    expect(dias.map(({ id }) => id)).toEqual([5, undefined]);
    expect(dias[0].ejercicios.map(({ id }) => id)).toEqual([undefined]);
  });
});
