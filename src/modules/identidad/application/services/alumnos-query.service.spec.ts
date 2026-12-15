import { AlumnoConCuenta, AlumnoResumen } from '../../domain/alumno';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { AlumnosQueryService } from './alumnos-query.service';

class AlumnoRepositoryFalso extends AlumnoRepository {
  resultado: AlumnoResumen[] = [];
  entrenadorIdsConsultados: number[] = [];

  buscarPorDni(): Promise<AlumnoConCuenta | null> {
    return Promise.resolve(null);
  }

  listarPorEntrenador(entrenadorId: number): Promise<AlumnoResumen[]> {
    this.entrenadorIdsConsultados.push(entrenadorId);
    return Promise.resolve(this.resultado);
  }

  existeDeEntrenador(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

describe('AlumnosQueryService', () => {
  const crearEscenario = () => {
    const repositorio = new AlumnoRepositoryFalso();
    const servicio = new AlumnosQueryService(repositorio);

    return { repositorio, servicio };
  };

  // El orden lo garantiza el adaptador; se verifica en el e2e del ciclo 5.2.
  it('US-02: devuelve solo los alumnos del entrenador consultado', async () => {
    const { repositorio, servicio } = crearEscenario();
    repositorio.resultado = [
      { id: 20, nombre: 'Lucas', apellido: 'Medina' },
      { id: 21, nombre: 'Sofía', apellido: 'Ramírez' },
    ];

    const resultado = await servicio.listar(10);

    expect(repositorio.entrenadorIdsConsultados).toEqual([10]);
    expect(resultado).toEqual([
      { id: 20, nombre: 'Lucas', apellido: 'Medina' },
      { id: 21, nombre: 'Sofía', apellido: 'Ramírez' },
    ]);
  });

  it('US-02: devuelve una lista vacía cuando el entrenador no tiene alumnos', async () => {
    const { repositorio, servicio } = crearEscenario();
    repositorio.resultado = [];

    const resultado = await servicio.listar(10);

    expect(repositorio.entrenadorIdsConsultados).toEqual([10]);
    expect(resultado).toEqual([]);
  });

  it('US-02: la respuesta no expone DNI ni datos de cuenta', async () => {
    const { repositorio, servicio } = crearEscenario();
    repositorio.resultado = [{ id: 20, nombre: 'Lucas', apellido: 'Medina' }];

    const resultado = await servicio.listar(10);

    expect(Object.keys(resultado[0]).sort()).toEqual([
      'apellido',
      'id',
      'nombre',
    ]);
    expect(resultado[0]).not.toHaveProperty('dni');
    expect(resultado[0]).not.toHaveProperty('entrenadorId');
    expect(resultado[0]).not.toHaveProperty('tieneCuenta');
  });
});
