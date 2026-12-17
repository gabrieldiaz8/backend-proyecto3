import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { EjercicioBanco } from '../../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../../src/modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../../src/modules/identidad/infrastructure/security/hash.service';
import { Rutina } from '../../src/modules/planificacion/domain/rutina';
import { RutinaRepository } from '../../src/modules/planificacion/domain/rutina.repository';
import { VigenciaService } from '../../src/modules/planificacion/domain/vigencia.service';
import { PlanificacionModule } from '../../src/modules/planificacion/planificacion.module';

async function prepararUsuarios(app: INestApplication<App>, datos: DataSource) {
  const entrenadores = datos.getRepository(Entrenador);
  const entrenadorA = await entrenadores.save({
    nombre: 'Entrenador A',
    apellido: 'Prueba',
  });
  const [alumnoA, alumnoB] = await datos.getRepository(Alumno).save([
    {
      nombre: 'Alumno A',
      apellido: 'Prueba',
      dni: '90000001',
      entrenador: entrenadorA,
    },
    {
      nombre: 'Alumno B',
      apellido: 'Prueba',
      dni: '90000002',
      entrenador: entrenadorA,
    },
  ]);
  const password = randomBytes(24).toString('hex');
  const contrasenaHash = await app.get(HashService).hashear(password);
  const cuentas = datos.getRepository(Cuenta);
  const http = request(app.getHttpServer());

  async function ingresar(
    alias: string,
    entrenador: Entrenador | null,
    alumno: Alumno | null,
  ): Promise<string> {
    const email = alias + '@mi-rutina.example';
    const rol = entrenador ? 'ENTRENADOR' : 'ALUMNO';
    await cuentas.save({
      correo: email,
      contrasenaHash,
      rol,
      entrenador,
      alumno,
    });
    const respuesta = await http
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    const sesion: unknown = respuesta.body;

    if (
      typeof sesion !== 'object' ||
      sesion === null ||
      !('token' in sesion) ||
      typeof sesion.token !== 'string' ||
      !sesion.token ||
      !('rol' in sesion) ||
      sesion.rol !== rol ||
      !('usuario' in sesion) ||
      typeof sesion.usuario !== 'object' ||
      sesion.usuario === null ||
      !('id' in sesion.usuario) ||
      sesion.usuario.id !== (entrenador ?? alumno)?.id
    ) {
      throw new Error(
        'El login no devolvió la sesión del usuario de prueba esperado.',
      );
    }
    return sesion.token;
  }

  return {
    alumnoAId: alumnoA.id,
    alumnoBId: alumnoB.id,
    tokens: {
      alumnoA: await ingresar('alumno-a', null, alumnoA),
      alumnoB: await ingresar('alumno-b', null, alumnoB),
      entrenadorA: await ingresar('entrenador-a', entrenadorA, null),
    },
  };
}

function idGuardado({ id }: { id: number | null }): number {
  if (id === null) throw new Error('Se esperaba una identidad persistida.');
  return id;
}

export async function prepararFixturesMiRutina(app: INestApplication<App>) {
  const datos = app.get(DataSource);
  const usuarios = await prepararUsuarios(app, datos);
  const planificacion = app.select(PlanificacionModule);
  const rutinas = planificacion.get(RutinaRepository, { strict: true });
  const vigencia = planificacion.get(VigenciaService, { strict: true });
  const [sentadilla, remo, press] = await datos
    .getRepository(EjercicioBanco)
    .save([
      { nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      { nombre: 'Remo', grupoMuscular: 'Espalda' },
      { nombre: 'Press', grupoMuscular: 'Pecho' },
    ]);
  const primerInicio = '2026-05-04';
  const siguienteInicio = '2026-06-03';
  const principal = Rutina.crearBorrador({
    alumnoId: usuarios.alumnoAId,
    nombre: 'Fuerza de base',
    descripcion: 'Control técnico antes de subir la carga.',
    duracionSemanas: 4,
  });
  for (const nombre of ['Técnica', 'Fuerza', 'Día retirado']) {
    principal.agregarDia(nombre, primerInicio);
  }

  const conDias = await rutinas.guardar(principal);
  const [tecnica, fuerza, retirado] = conDias.dias.map(idGuardado);
  conDias.agregarEjercicio(
    tecnica,
    { ejercicioBancoId: sentadilla.id },
    primerInicio,
  );
  conDias.agregarEjercicio(fuerza, { ejercicioBancoId: remo.id }, primerInicio);
  conDias.agregarEjercicio(
    fuerza,
    {
      ejercicioBancoId: sentadilla.id,
      descansoSegundos: 90,
      indicaciones: 'Controlar la bajada.',
    },
    primerInicio,
  );
  conDias.agregarEjercicio(
    fuerza,
    { ejercicioBancoId: press.id },
    primerInicio,
  );
  conDias.agregarEjercicio(
    retirado,
    { ejercicioBancoId: press.id },
    primerInicio,
  );

  const conEjercicios = await rutinas.guardar(conDias);
  const [diaTecnica, diaFuerza, diaRetirado] = conEjercicios.dias;
  const [sentadillaTecnica] = diaTecnica.ejercicios.map(idGuardado);
  const [remoFuerza, sentadillaFuerza, ejercicioRetirado] =
    diaFuerza.ejercicios.map(idGuardado);
  const [ejercicioDelDiaRetirado] = diaRetirado.ejercicios.map(idGuardado);
  conEjercicios.modificarDia(fuerza, { orden: 1 }, primerInicio);
  conEjercicios.modificarEjercicio(
    sentadillaFuerza,
    { orden: 1 },
    primerInicio,
  );
  conEjercicios.quitarEjercicio(ejercicioRetirado, primerInicio);
  conEjercicios.quitarDia(retirado, primerInicio);

  conEjercicios.configurarSeries(
    sentadillaFuerza,
    1,
    [12, 12, 12],
    primerInicio,
  );
  conEjercicios.configurarSeries(
    sentadillaFuerza,
    2,
    [10, 10, 10],
    primerInicio,
  );
  conEjercicios.configurarSeries(
    sentadillaFuerza,
    3,
    [8, 8, 8, 8],
    primerInicio,
  );
  conEjercicios.configurarSeries(remoFuerza, 2, [12, 9], primerInicio);
  conEjercicios.configurarRir(1, 3, primerInicio);
  conEjercicios.configurarRir(2, 2, primerInicio);
  conEjercicios.configurarRir(3, 0, primerInicio);
  const publicada = await rutinas.guardar(
    vigencia.publicar(conEjercicios, [], primerInicio, primerInicio),
  );

  const segunda = Rutina.crearBorrador({
    alumnoId: usuarios.alumnoAId,
    nombre: 'Siguiente ciclo',
    duracionSemanas: 2,
  });
  segunda.agregarDia('Continuidad', primerInicio);
  const segundaConDia = await rutinas.guardar(segunda);
  const diaSiguiente = idGuardado(segundaConDia.dias[0]);
  segundaConDia.agregarEjercicio(
    diaSiguiente,
    { ejercicioBancoId: press.id },
    primerInicio,
  );
  const segundaConEjercicio = await rutinas.guardar(segundaConDia);
  const pressSiguiente = idGuardado(segundaConEjercicio.dias[0].ejercicios[0]);
  segundaConEjercicio.configurarSeries(pressSiguiente, 1, [7, 5], primerInicio);
  segundaConEjercicio.configurarRir(2, 1, primerInicio);
  const siguiente = await rutinas.guardar(
    vigencia.publicar(
      segundaConEjercicio,
      [publicada],
      siguienteInicio,
      primerInicio,
    ),
  );
  const borrador = await rutinas.guardar(
    Rutina.crearBorrador({
      alumnoId: usuarios.alumnoAId,
      nombre: 'Borrador sin publicar',
      duracionSemanas: 1,
    }),
  );

  return {
    ...usuarios,
    rutinas,
    principalId: publicada.id,
    siguienteId: siguiente.id,
    borradorId: borrador.id,
    dias: { fuerza, tecnica, retirado, siguiente: diaSiguiente },
    ejercicios: {
      sentadillaFuerza,
      remoFuerza,
      sentadillaTecnica,
      ejercicioRetirado,
      ejercicioDelDiaRetirado,
      pressSiguiente,
    },
    banco: { sentadilla: sentadilla.id, remo: remo.id, press: press.id },
  };
}
