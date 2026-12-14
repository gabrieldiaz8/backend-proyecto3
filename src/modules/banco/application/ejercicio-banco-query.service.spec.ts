import { EjercicioBanco } from '../domain/ejercicio-banco';
import {
  CriteriosEjercicioBanco,
  EjercicioBancoRepository,
} from '../domain/ejercicio-banco.repository';
import { EjercicioBancoQueryService } from './ejercicio-banco-query.service';

class EjercicioBancoRepositoryFalso extends EjercicioBancoRepository {
  buscarResultado: EjercicioBanco[] = [];
  idsResultado: EjercicioBanco[] = [];
  criteriosRecibidos: CriteriosEjercicioBanco[] = [];
  idsRecibidos: number[][] = [];

  buscar(criterios: CriteriosEjercicioBanco): Promise<EjercicioBanco[]> {
    this.criteriosRecibidos.push(criterios);
    return Promise.resolve(this.buscarResultado);
  }

  listarGruposMusculares(): Promise<string[]> {
    return Promise.resolve([]);
  }

  obtenerPorIds(ids: number[]): Promise<EjercicioBanco[]> {
    this.idsRecibidos.push(ids);
    return Promise.resolve(this.idsResultado);
  }
}

const crearEscenario = () => {
  const repositorio = new EjercicioBancoRepositoryFalso();
  const servicio = new EjercicioBancoQueryService(repositorio);

  return { repositorio, servicio };
};

describe('EjercicioBancoQueryService', () => {
  it('US-04: mapea los ejercicios a DTO con snake_case', async () => {
    const { repositorio, servicio } = crearEscenario();
    repositorio.buscarResultado = [
      new EjercicioBanco(1, 'Sentadilla', 'Piernas'),
    ];
    const criterios: CriteriosEjercicioBanco = {
      nombre: 'Sentadilla',
      grupoMuscular: 'Piernas',
    };

    const resultado = await servicio.buscar(criterios);

    expect(resultado).toEqual([
      { id: 1, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
    ]);
    expect(Object.keys(resultado[0]).sort()).toEqual([
      'grupo_muscular',
      'id',
      'nombre',
    ]);
    expect(resultado[0]).not.toHaveProperty('grupoMuscular');
    expect(repositorio.criteriosRecibidos).toEqual([criterios]);
  });

  it('US-04: obtenerPorIds devuelve el dominio con camelCase', async () => {
    const { repositorio, servicio } = crearEscenario();
    repositorio.idsResultado = [new EjercicioBanco(7, 'Press banca', 'Pecho')];

    const resultado = await servicio.obtenerPorIds([7]);

    expect(resultado).toEqual([
      { id: 7, nombre: 'Press banca', grupoMuscular: 'Pecho' },
    ]);
    expect(resultado[0]).not.toHaveProperty('grupo_muscular');
    expect(repositorio.idsRecibidos).toEqual([[7]]);
  });
});
