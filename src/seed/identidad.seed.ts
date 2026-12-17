import { EntityManager } from 'typeorm';
import { Alumno } from '../modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../modules/identidad/infrastructure/security/hash.service';

const CONTRASENA_PRUEBA = 'Prueba1234'; // Solo para desarrollo local.

type AlumnoSeed = {
  nombre: string;
  apellido: string;
  dni: string;
  correo?: string;
};

type EntrenadorSeed = {
  nombre: string;
  apellido: string;
  correo: string;
  alumnos: AlumnoSeed[];
};

export const ENTRENADORES: EntrenadorSeed[] = [
  {
    nombre: 'Marta',
    apellido: 'Ferreyra',
    correo: 'marta.ferreyra@demo.test',
    alumnos: [
      {
        nombre: 'Lucas',
        apellido: 'Medina',
        dni: '90000001',
        correo: 'lucas.medina@demo.test',
      },
      { nombre: 'Sofía', apellido: 'Ramírez', dni: '90000002' },
      { nombre: 'Mateo', apellido: 'Sosa', dni: '90000003' },
    ],
  },
  {
    nombre: 'Tomas',
    apellido: 'Gambino',
    correo: 'tomasgambino@gmail.com',
    alumnos: [
      { nombre: 'Julieta', apellido: 'Acosta', dni: '90000004' },
      { nombre: 'Bruno', apellido: 'Ríos', dni: '90000005' },
    ],
  },
  {
    nombre: 'Gabriel',
    apellido: 'Diaz',
    correo: 'gabrieldiaz@gmail.com',
    alumnos: [
      { nombre: 'Camila', apellido: 'Torres', dni: '90000006' },
      { nombre: 'Facundo', apellido: 'Benítez', dni: '90000007' },
    ],
  },
  {
    nombre: 'Mateo',
    apellido: 'Broilo',
    correo: 'mateobroilo@gmail.com',
    alumnos: [
      { nombre: 'Valentina', apellido: 'López', dni: '90000008' },
      { nombre: 'Joaquín', apellido: 'Herrera', dni: '90000009' },
    ],
  },
  {
    nombre: 'Lorenzo',
    apellido: 'Gonzalez',
    correo: 'lorenzogonzalez@gmail.com',
    alumnos: [
      { nombre: 'Martina', apellido: 'Silva', dni: '90000010' },
      { nombre: 'Thiago', apellido: 'Fernández', dni: '90000011' },
    ],
  },
  {
    nombre: 'Imanol',
    apellido: 'Barrionuevo',
    correo: 'imanolbarrionuevo@gmail.com',
    alumnos: [
      { nombre: 'Agustina', apellido: 'Castro', dni: '90000012' },
      { nombre: 'Franco', apellido: 'Romero', dni: '90000013' },
    ],
  },
];

const obtenerContrasenaSemilla = (): string => {
  const contrasenaConfigurada = process.env.SEED_DEMO_PASSWORD;

  if (process.env.NODE_ENV === 'production') {
    if (!contrasenaConfigurada || contrasenaConfigurada.trim().length < 12) {
      throw new Error(
        'En producción, SEED_DEMO_PASSWORD debe tener al menos 12 caracteres.',
      );
    }
    return contrasenaConfigurada;
  }

  return contrasenaConfigurada ?? CONTRASENA_PRUEBA;
};

export const sembrarIdentidad = async (
  manager: EntityManager,
  hashService: HashService,
): Promise<void> => {
  const repositorioEntrenador = manager.getRepository(Entrenador);
  const repositorioAlumno = manager.getRepository(Alumno);
  const repositorioCuenta = manager.getRepository(Cuenta);
  const contrasena = obtenerContrasenaSemilla();
  let hash: string | null = null;

  const obtenerHash = async (): Promise<string> => {
    if (hash === null) {
      hash = await hashService.hashear(contrasena);
    }

    return hash;
  };

  for (const datosEntrenador of ENTRENADORES) {
    const cuentaEntrenador = await repositorioCuenta.findOne({
      where: { correo: datosEntrenador.correo },
      relations: { entrenador: true },
    });

    if (cuentaEntrenador && (cuentaEntrenador.rol !== 'ENTRENADOR' || !cuentaEntrenador.entrenador)) {
      throw new Error('El correo de entrenador ya pertenece a otra cuenta: ' + datosEntrenador.correo);
    }

    let entrenador = cuentaEntrenador?.entrenador ?? null;

    if (!entrenador) {
      // El correo identifica la cuenta. El nombre solo sirve para reutilizar
      // un entrenador previamente sembrado antes de crear su cuenta.
      entrenador = await repositorioEntrenador.findOne({
        where: {
          nombre: datosEntrenador.nombre,
          apellido: datosEntrenador.apellido,
        },
      });
    }

    if (!entrenador) {
      entrenador = await repositorioEntrenador.save(
        repositorioEntrenador.create({
          nombre: datosEntrenador.nombre,
          apellido: datosEntrenador.apellido,
        }),
      );
    }

    if (!cuentaEntrenador) {
      await repositorioCuenta.save(
        repositorioCuenta.create({
          correo: datosEntrenador.correo,
          contrasenaHash: await obtenerHash(),
          rol: 'ENTRENADOR',
          entrenador,
          alumno: null,
        }),
      );
    }

    for (const datosAlumno of datosEntrenador.alumnos) {
      let alumno = await repositorioAlumno.findOne({
        where: { dni: datosAlumno.dni },
      });

      if (alumno && (alumno.nombre !== datosAlumno.nombre || alumno.apellido !== datosAlumno.apellido)) {
        throw new Error('El DNI ya pertenece a otro alumno: ' + datosAlumno.dni);
      }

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

      const correo =
        datosAlumno.correo ??
        `${datosAlumno.nombre}.${datosAlumno.apellido}`
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/\s+/g, '.') + '@demo.test';

      const cuentaPorCorreo = await repositorioCuenta.findOne({
        where: { correo },
        relations: { alumno: true },
      });
      if (cuentaPorCorreo && (cuentaPorCorreo.rol !== 'ALUMNO' || cuentaPorCorreo.alumno?.id !== alumno.id)) {
        throw new Error('El correo de alumno ya pertenece a otra cuenta: ' + correo);
      }
      const cuentaAlumno = await repositorioCuenta.findOne({
        where: { alumno: { id: alumno.id } },
      });

      if (!cuentaAlumno) {
        await repositorioCuenta.save(
          repositorioCuenta.create({
            correo,
            contrasenaHash: await obtenerHash(),
            rol: 'ALUMNO',
            entrenador: null,
            alumno,
          }),
        );
      }
    }
  }
};
