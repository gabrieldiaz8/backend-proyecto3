import { BuscarEjerciciosQueryFactory } from './buscar-ejercicios-query.factory';

describe('BuscarEjerciciosQueryFactory', () => {
  it('US-04: recorta espacios en nombre y grupo muscular', () => {
    const query = BuscarEjerciciosQueryFactory.crear({
      nombre: '  Pecho  ',
      grupo_muscular: '  Empuje ',
    });

    expect(query.nombre).toBe('Pecho');
    expect(query.grupoMuscular).toBe('Empuje');
  });

  it('US-04: un nombre o grupo vacío equivale a sin filtro', () => {
    const soloEspacios = BuscarEjerciciosQueryFactory.crear({
      nombre: '   ',
      grupo_muscular: '',
    });
    const vacia = BuscarEjerciciosQueryFactory.crear({});

    expect(soloEspacios.nombre).toBeUndefined();
    expect(soloEspacios.grupoMuscular).toBeUndefined();
    expect(vacia.nombre).toBeUndefined();
    expect(vacia.grupoMuscular).toBeUndefined();
  });

  it('US-04: ignora valores que no son texto', () => {
    const query = BuscarEjerciciosQueryFactory.crear({
      nombre: 123,
      grupo_muscular: { valor: 'Pecho' },
    });
    const conArray = BuscarEjerciciosQueryFactory.crear({
      nombre: ['Pecho'],
      grupo_muscular: null,
    });

    expect(query.nombre).toBeUndefined();
    expect(query.grupoMuscular).toBeUndefined();
    expect(conArray.nombre).toBeUndefined();
    expect(conArray.grupoMuscular).toBeUndefined();
  });

  it('US-04: pasa grupo_muscular (snake_case) a grupoMuscular (camelCase)', () => {
    const query = BuscarEjerciciosQueryFactory.crear({
      grupo_muscular: 'Piernas',
    });

    expect(query.grupoMuscular).toBe('Piernas');
    expect(query).not.toHaveProperty('grupo_muscular');
  });
});
