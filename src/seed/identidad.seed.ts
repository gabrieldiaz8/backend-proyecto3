import { EntityManager } from 'typeorm';
import { Alumno } from '../modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../modules/identidad/infrastructure/security/hash.service';

const CONTRASENA_PRUEBA = 'Prueba1234'; // Solo desarrollo.

const ENTRENADOR = {
  nombre: 'Marta',
  apellido: 'Ferreyra',
};

const CORREO_ENTRENADOR = 'marta.ferreyra@demo.test';

type AlumnoSeed = {
  nombre: string;
  apellido: string;
  dni: string;
  correo?: string;
};

const ALUMNOS: AlumnoSeed[] = [
  {
    nombre: 'Lucas',
    apellido: 'Medina',
    dni: '90000001',
    correo: 'lucas.medina@demo.test',
  },
  {
    nombre: 'Sofía',
    apellido: 'Ramírez',
    dni: '90000002',
  },
  {
    nombre: 'Mateo',
    apellido: 'Sosa',
    dni: '90000003',
  },
];

export const sembrarIdentidad = async (
  manager: EntityManager,
  hashService: HashService,
): Promise<void> => {
  const repositorioEntrenador = manager.getRepository(Entrenador);
  const repositorioAlumno = manager.getRepository(Alumno);
  const repositorioCuenta = manager.getRepository(Cuenta);

  let hash: string | null = null;

  const obtenerHash = async (): Promise<string> => {
    if (hash === null) {
      hash = await hashService.hashear(CONTRASENA_PRUEBA);
    }

    return hash;
  };

  const cuentaEntrenador = await repositorioCuenta.findOne({
    where: { correo: CORREO_ENTRENADOR },
    relations: { entrenador: true },
  });

  let entrenador = cuentaEntrenador?.entrenador ?? null;

  if (!entrenador) {
    // Limitación: nombre + apellido no es una clave única. Si otra semilla
    // crea un entrenador homónimo, esta búsqueda podría engancharse a él.
    entrenador = await repositorioEntrenador.findOne({
      where: {
        nombre: ENTRENADOR.nombre,
        apellido: ENTRENADOR.apellido,
      },
    });
  }

  if (!entrenador) {
    entrenador = await repositorioEntrenador.save(
      repositorioEntrenador.create({
        nombre: ENTRENADOR.nombre,
        apellido: ENTRENADOR.apellido,
      }),
    );
  }

  if (!cuentaEntrenador) {
    await repositorioCuenta.save(
      repositorioCuenta.create({
        correo: CORREO_ENTRENADOR,
        contrasenaHash: await obtenerHash(),
        rol: 'ENTRENADOR',
        entrenador,
        alumno: null,
      }),
    );
  }

  for (const datosAlumno of ALUMNOS) {
    let alumno = await repositorioAlumno.findOne({
      where: { dni: datosAlumno.dni },
    });

    if (!alumno) {
      alumno = await repositorioAlumno.save(
        repositorioAlumno.create({
          nombre: datosAlumno.nombre,
          apellido: datosAlumno.apellido,
          dni: datosAlumno.dni,
          entrenador,
        }),
      );
    }

    if (!datosAlumno.correo) {
      continue;
    }

    const cuentaAlumno = await repositorioCuenta.findOne({
      where: { correo: datosAlumno.correo },
    });

    if (!cuentaAlumno) {
      await repositorioCuenta.save(
        repositorioCuenta.create({
          correo: datosAlumno.correo,
          contrasenaHash: await obtenerHash(),
          rol: 'ALUMNO',
          entrenador: null,
          alumno,
        }),
      );
    }
  }
};
