import { Controller, Get, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  ERROR_ALUMNO_NO_ENCONTRADO,
  ERROR_CORREO_YA_EN_USO,
  ERROR_DATOS_INVALIDOS,
  ERROR_DNI_YA_TIENE_CUENTA,
} from '../src/modules/common/domain/mensajes-error';
import { configurarApp } from '../src/modules/common/http/configurar-app';
import { Alumno } from '../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../src/modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../src/modules/identidad/infrastructure/security/hash.service';
import { UsuarioAutenticado } from '../src/modules/identidad/presentation/decorators/usuario-autenticado.decorator';

jest.setTimeout(30000);

const SUFIJO = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;
const CONTRASENA = 'Prueba1234';

let secuenciaDni = 0;
const nuevoDni = (): string =>
  String(20000000 + (Date.now() % 1000000) + secuenciaDni++).padStart(8, '0');

const correoDe = (etiqueta: string): string =>
  `e2e-cuentas-${SUFIJO}-${etiqueta}@demo.test`;

type CuerpoCuenta = {
  token: string;
  rol: 'ALUMNO';
  usuario: {
    id: number;
    nombre: string;
    apellido: string;
  };
};

@Controller('pruebas-cuentas')
class PruebasCuentasController {
  @Get('usuario')
  usuario(
    @UsuarioAutenticado() usuario: UsuarioAutenticado,
  ): UsuarioAutenticado {
    return usuario;
  }
}

describe('Cuentas (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtService: JwtService;

  let entrenadorDueno: Entrenador;
  let entrenadorOtro: Entrenador;

  let alumnoFeliz: Alumno;
  let alumnoToken: Alumno;
  let alumnoConCuenta: Alumno;
  let alumnoCorreoEnUso: Alumno;
  let alumnoCapitalizacion: Alumno;
  let alumnoEntrenadorExtra: Alumno;
  let alumnoDatosInvalidos: Alumno;

  const alumnosCarreraDni: Alumno[] = [];
  const alumnosCarreraCorreoA: Alumno[] = [];
  const alumnosCarreraCorreoB: Alumno[] = [];

  const correosUsados: string[] = [];
  const idsAlumnos: number[] = [];
  const idsEntrenadores: number[] = [];

  const correoConCuenta = correoDe('tomado');
  const correoConCuentaMayus = correoConCuenta
    .toUpperCase()
    .replace('@DEMO.TEST', '@Demo.Test');

  const postCuenta = (cuerpo: unknown) =>
    request(app.getHttpServer())
      .post('/api/cuentas')
      .send(cuerpo as object);

  const leerCuenta = (respuesta: { body: unknown }): CuerpoCuenta =>
    respuesta.body as CuerpoCuenta;

  const crearAlumno = async (etiqueta: string): Promise<Alumno> => {
    const repoAlumno = dataSource.getRepository(Alumno);
    const alumno = await repoAlumno.save(
      repoAlumno.create({
        nombre: `Nombre ${etiqueta}`,
        apellido: `Apellido ${etiqueta}`,
        dni: nuevoDni(),
        entrenador: entrenadorDueno,
      }),
    );
    idsAlumnos.push(alumno.id);
    return alumno;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PruebasCuentasController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);

    const repoEntrenador = dataSource.getRepository(Entrenador);
    const repoCuenta = dataSource.getRepository(Cuenta);

    entrenadorDueno = await repoEntrenador.save(
      repoEntrenador.create({
        nombre: 'Entrenador',
        apellido: `Dueno ${SUFIJO}`,
      }),
    );
    entrenadorOtro = await repoEntrenador.save(
      repoEntrenador.create({
        nombre: 'Entrenador',
        apellido: `Otro ${SUFIJO}`,
      }),
    );
    idsEntrenadores.push(entrenadorDueno.id, entrenadorOtro.id);

    alumnoFeliz = await crearAlumno('feliz');
    alumnoToken = await crearAlumno('token');
    alumnoConCuenta = await crearAlumno('con-cuenta');
    alumnoCorreoEnUso = await crearAlumno('correo-uso');
    alumnoCapitalizacion = await crearAlumno('capitalizacion');
    alumnoEntrenadorExtra = await crearAlumno('entrenador-extra');
    alumnoDatosInvalidos = await crearAlumno('datos-invalidos');

    for (let i = 0; i < 3; i += 1) {
      alumnosCarreraDni.push(await crearAlumno(`carrera-dni-${i}`));
      alumnosCarreraCorreoA.push(await crearAlumno(`carrera-correo-a-${i}`));
      alumnosCarreraCorreoB.push(await crearAlumno(`carrera-correo-b-${i}`));
    }

    correosUsados.push(correoConCuenta);
    const hash = await app.get(HashService).hashear(CONTRASENA);
    await repoCuenta.save(
      repoCuenta.create({
        correo: correoConCuenta,
        contrasenaHash: hash,
        rol: 'ALUMNO',
        entrenador: null,
        alumno: alumnoConCuenta,
      }),
    );
  });

  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
        const repoCuenta = dataSource.getRepository(Cuenta);
        const repoAlumno = dataSource.getRepository(Alumno);
        const repoEntrenador = dataSource.getRepository(Entrenador);

        if (correosUsados.length > 0) {
          await repoCuenta.delete({ correo: In(correosUsados) });
        }
        if (idsAlumnos.length > 0) {
          await repoCuenta.delete({ alumno: { id: In(idsAlumnos) } });
          await repoAlumno.delete({ id: In(idsAlumnos) });
        }
        if (idsEntrenadores.length > 0) {
          await repoEntrenador.delete({ id: In(idsEntrenadores) });
        }
      }
    } finally {
      await app?.close();
    }
  });

  it('US-24: crea la cuenta y responde 201 con token, rol y usuario sin dni ni contraseña ni hash', async () => {
    const correo = correoDe('feliz');
    correosUsados.push(correo);

    const respuesta = await postCuenta({
      email: correo,
      password: CONTRASENA,
      dni: alumnoFeliz.dni,
    }).expect(201);

    const cuerpo = leerCuenta(respuesta);
    expect(Object.keys(cuerpo).sort()).toEqual(['rol', 'token', 'usuario']);
    expect(cuerpo.rol).toBe('ALUMNO');
    expect(cuerpo.usuario).toEqual({
      id: alumnoFeliz.id,
      nombre: alumnoFeliz.nombre,
      apellido: alumnoFeliz.apellido,
    });
    expect(Object.keys(cuerpo.usuario).sort()).toEqual([
      'apellido',
      'id',
      'nombre',
    ]);

    const serializado = JSON.stringify(cuerpo);
    expect(serializado).not.toContain('dni');
    expect(serializado).not.toContain('password');
    expect(serializado).not.toContain('contrasena');
    expect(serializado).not.toContain('contrasenaHash');
    expect(serializado).not.toContain(CONTRASENA);
    expect(serializado).not.toContain(alumnoFeliz.dni);
    expect(cuerpo).not.toHaveProperty('correo');
    expect(cuerpo.usuario).not.toHaveProperty('correo');

    const payload = jwtService.verify<Record<string, unknown>>(cuerpo.token);
    expect(payload).toMatchObject({
      rol: 'ALUMNO',
      usuario_id: alumnoFeliz.id,
    });
    expect(typeof payload.sub).toBe('number');
  });

  it('US-24: el token emitido sirve en una ruta autenticada', async () => {
    const correo = correoDe('token');
    correosUsados.push(correo);

    const alta = await postCuenta({
      email: correo,
      password: CONTRASENA,
      dni: alumnoToken.dni,
    }).expect(201);
    const token = leerCuenta(alta).token;

    const respuesta = await request(app.getHttpServer())
      .get('/api/pruebas-cuentas/usuario')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(respuesta.body).toEqual({
      cuentaId: jwtService.verify<{ sub: number }>(token).sub,
      rol: 'ALUMNO',
      alumnoId: alumnoToken.id,
    });
  });

  it('US-24: rechaza un DNI que no corresponde a un alumno dado de alta', async () => {
    const correo = correoDe('dni-inexistente');
    correosUsados.push(correo);

    await postCuenta({
      email: correo,
      password: CONTRASENA,
      dni: '99999999',
    })
      .expect(422)
      .expect({ error: ERROR_ALUMNO_NO_ENCONTRADO });
  });

  // Depende de la cuenta creada en beforeAll para alumnoConCuenta (no del 201 del test feliz).
  it('US-24: rechaza un DNI que ya tiene cuenta', async () => {
    const correo = correoDe('dni-ya-cuenta');
    correosUsados.push(correo);

    await postCuenta({
      email: correo,
      password: CONTRASENA,
      dni: alumnoConCuenta.dni,
    })
      .expect(422)
      .expect({ error: ERROR_DNI_YA_TIENE_CUENTA });
  });

  it('US-24: rechaza un correo ya en uso', async () => {
    await postCuenta({
      email: correoConCuenta,
      password: CONTRASENA,
      dni: alumnoCorreoEnUso.dni,
    })
      .expect(422)
      .expect({ error: ERROR_CORREO_YA_EN_USO });

    const cuenta = await dataSource.getRepository(Cuenta).findOne({
      where: { alumno: { id: alumnoCorreoEnUso.id } },
    });
    expect(cuenta).toBeNull();
  });

  it('US-24: rechaza un correo ya en uso aunque cambie la capitalización', async () => {
    // alumnoCapitalizacion NO tiene cuenta: si falla por DNI ya con cuenta, el test sería engañoso.
    await postCuenta({
      email: correoConCuentaMayus,
      password: CONTRASENA,
      dni: alumnoCapitalizacion.dni,
    })
      .expect(422)
      .expect({ error: ERROR_CORREO_YA_EN_USO });

    const cuenta = await dataSource.getRepository(Cuenta).findOne({
      where: { alumno: { id: alumnoCapitalizacion.id } },
    });
    expect(cuenta).toBeNull();
  });

  it.each([
    ['correo sin formato', { email: 'sin-formato', password: CONTRASENA }],
    [
      'contraseña de 7 caracteres',
      { email: correoDe('inv-pass'), password: 'Corta12' },
    ],
    ['DNI con letras', { email: correoDe('inv-dni-letras'), dni: '12AB5678' }],
    ['DNI de 6 dígitos', { email: correoDe('inv-dni-corto'), dni: '123456' }],
  ])('US-24: rechaza datos inválidos (%s)', async (_caso, parcial) => {
    const cuerpo = {
      email: correoDe('dato-invalido'),
      password: CONTRASENA,
      dni: alumnoDatosInvalidos.dni,
      ...parcial,
    };
    correosUsados.push(cuerpo.email);

    await postCuenta(cuerpo)
      .expect(422)
      .expect({ error: ERROR_DATOS_INVALIDOS });

    const cuenta = await dataSource.getRepository(Cuenta).findOne({
      where: { alumno: { id: alumnoDatosInvalidos.id } },
    });
    expect(cuenta).toBeNull();
  });

  it('US-24: ignora entrenador_id extra y crea la cuenta del alumno del alta', async () => {
    const correo = correoDe('entrenador-extra');
    correosUsados.push(correo);

    const respuesta = await postCuenta({
      email: correo,
      password: CONTRASENA,
      dni: alumnoEntrenadorExtra.dni,
      entrenador_id: entrenadorOtro.id,
    }).expect(201);

    const cuerpo = leerCuenta(respuesta);
    expect(cuerpo.rol).toBe('ALUMNO');
    expect(cuerpo.usuario).toEqual({
      id: alumnoEntrenadorExtra.id,
      nombre: alumnoEntrenadorExtra.nombre,
      apellido: alumnoEntrenadorExtra.apellido,
    });

    const payload = jwtService.verify<Record<string, unknown>>(cuerpo.token);
    expect(payload).toMatchObject({
      rol: 'ALUMNO',
      usuario_id: alumnoEntrenadorExtra.id,
    });

    const alumno = await dataSource.getRepository(Alumno).findOne({
      where: { id: alumnoEntrenadorExtra.id },
      relations: { entrenador: true },
    });
    expect(alumno?.entrenador.id).toBe(entrenadorDueno.id);

    const cuenta = await dataSource.getRepository(Cuenta).findOne({
      where: { alumno: { id: alumnoEntrenadorExtra.id } },
      relations: { entrenador: true, alumno: true },
    });
    expect(cuenta?.alumno?.id).toBe(alumnoEntrenadorExtra.id);
    expect(cuenta?.entrenador).toBeNull();
  });

  it.each([0, 1, 2])(
    'US-24: dos POST simultáneos con el mismo DNI devuelven 201 y 422 (repetición %i)',
    async (i) => {
      const alumno = alumnosCarreraDni[i];
      const correoA = correoDe(`dni-race-a-${i}`);
      const correoB = correoDe(`dni-race-b-${i}`);
      correosUsados.push(correoA, correoB);

      const [r1, r2] = await Promise.all([
        postCuenta({ email: correoA, password: CONTRASENA, dni: alumno.dni }),
        postCuenta({ email: correoB, password: CONTRASENA, dni: alumno.dni }),
      ]);

      const respuestas = [r1, r2];
      const codigos = respuestas.map((r) => r.status).sort();
      expect(codigos).toEqual([201, 422]);

      const rechazo = respuestas.find((r) => r.status === 422);
      expect(rechazo?.body).toEqual({ error: ERROR_DNI_YA_TIENE_CUENTA });

      const cuentas = await dataSource.getRepository(Cuenta).find({
        where: { alumno: { id: alumno.id } },
      });
      expect(cuentas).toHaveLength(1);
    },
  );

  it.each([0, 1, 2])(
    'US-24: dos POST simultáneos con el mismo correo devuelven 201 y 422 (repetición %i)',
    async (i) => {
      const alumnoA = alumnosCarreraCorreoA[i];
      const alumnoB = alumnosCarreraCorreoB[i];
      const correo = correoDe(`correo-race-${i}`);
      correosUsados.push(correo);

      const [r1, r2] = await Promise.all([
        postCuenta({ email: correo, password: CONTRASENA, dni: alumnoA.dni }),
        postCuenta({ email: correo, password: CONTRASENA, dni: alumnoB.dni }),
      ]);

      const respuestas = [r1, r2];
      const codigos = respuestas.map((r) => r.status).sort();
      expect(codigos).toEqual([201, 422]);

      const rechazo = respuestas.find((r) => r.status === 422);
      expect(rechazo?.body).toEqual({ error: ERROR_CORREO_YA_EN_USO });

      const cuentas = await dataSource.getRepository(Cuenta).find({
        where: { correo },
      });
      expect(cuentas).toHaveLength(1);
    },
  );
});
