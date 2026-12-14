import { AlumnoConCuenta, AlumnoResumen } from '../../domain/alumno';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { PertenenciaService } from './pertenencia.service';

class AlumnoRepositoryFalso extends AlumnoRepository {
  private readonly entrenadorPorAlumno = new Map<number, number>([[20, 10]]);
  consultas: Array<[number, number]> = [];

  buscarPorDni(): Promise<AlumnoConCuenta | null> {
    return Promise.resolve(null);
  }

  listarPorEntrenador(): Promise<AlumnoResumen[]> {
    return Promise.resolve([]);
  }

  existeDeEntrenador(alumnoId: number, entrenadorId: number): Promise<boolean> {
    this.consultas.push([alumnoId, entrenadorId]);

    return Promise.resolve(
      this.entrenadorPorAlumno.get(alumnoId) === entrenadorId,
    );
  }
}

describe('PertenenciaService', () => {
  it('US-03: permite acceder al alumno propio del entrenador', async () => {
    const repositorio = new AlumnoRepositoryFalso();
    const servicio = new PertenenciaService(repositorio);

    const resultado = await servicio.perteneceAlEntrenador(20, 10);

    expect(resultado).toBe(true);
    expect(repositorio.consultas).toEqual([[20, 10]]);
  });

  it('US-03: rechaza el alumno de otro entrenador', async () => {
    const repositorio = new AlumnoRepositoryFalso();
    const servicio = new PertenenciaService(repositorio);

    const resultado = await servicio.perteneceAlEntrenador(20, 99);

    expect(resultado).toBe(false);
    expect(repositorio.consultas).toEqual([[20, 99]]);
  });

  it('US-03: rechaza el alumno inexistente', async () => {
    const repositorio = new AlumnoRepositoryFalso();
    const servicio = new PertenenciaService(repositorio);

    const resultado = await servicio.perteneceAlEntrenador(999, 10);

    expect(resultado).toBe(false);
    expect(repositorio.consultas).toEqual([[999, 10]]);
  });
});
