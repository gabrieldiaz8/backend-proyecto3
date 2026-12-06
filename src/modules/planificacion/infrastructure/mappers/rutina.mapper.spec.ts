import { Rutina } from '../../domain/rutina';
import { Rutina as RutinaEntity } from '../entities/rutina.entity';
import { RutinaMapper } from './rutina.mapper';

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
    });

    const rutina = RutinaMapper.aDominio(entidad);

    expect(rutina).toBeInstanceOf(Rutina);
    expect(rutina.id).toBe(12);
    expect(RutinaMapper.aEntidad(rutina)).toEqual(entidad);
  });
});
