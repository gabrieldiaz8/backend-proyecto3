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
import { DiaEntrenamiento } from '../../src/modules/planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../../src/modules/planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../../src/modules/planificacion/infrastructure/entities/rutina.entity';
import { RegistroEntrenamientoRepository } from '../../src/modules/registro/domain/registro-entrenamiento.repository';
import { RegistroEntrenamiento } from '../../src/modules/registro/domain/registro-entrenamiento';
import { RegistroModule } from '../../src/modules/registro/registro.module';

async function prepararUsuarios(app: INestApplication<App>, datos: DataSource) {
  const [entrenadorA, entrenadorB] = await datos
    .getRepository(Entrenador)
    .save([
      { nombre: 'Entrenador A', apellido: 'Prueba' },
      { nombre: 'Entrenador B', apellido: 'Prueba' },
    ]);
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

  const password = randomBytes(18).toString('hex');
  const contrasenaHash = await app.get(HashService).hashear(password);
  const cuentas = datos.getRepository(Cuenta);
  const http = request(app.getHttpServer());

  async function autenticar(
    nombre: string,
    entrenador: Entrenador | null,
    alumno: Alumno | null,
  ) {
    const email = nombre + '@seguimiento.example';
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
    const body: unknown = respuesta.body;
    if (
      typeof body !== 'object' ||
      body === null ||
      !('token' in body) ||
      typeof body.token !== 'string' ||
      !body.token ||
      !('rol' in body) ||
      body.rol !== rol ||
      !('usuario' in body) ||
      typeof body.usuario !== 'object' ||
      body.usuario === null ||
      !('id' in body.usuario) ||
      body.usuario.id !== (entrenador ?? alumno)?.id
    ) {
      throw new Error(
        'El login no devolvió una sesión de prueba para el usuario esperado.',
      );
    }
    return body.token;
  }

  return {
    alumnoA,
    alumnoB,
    tokens: {
      alumnoA: await autenticar('alumno-a', null, alumnoA),
      alumnoB: await autenticar('alumno-b', null, alumnoB),
      entrenadorA: await autenticar('entrenador-a', entrenadorA, null),
      entrenadorB: await autenticar('entrenador-b', entrenadorB, null),
    },
  };
}

export async function prepararFixturesSeguimiento(app: INestApplication<App>) {
  const datos = app.get(DataSource);
  const usuarios = await prepararUsuarios(app, datos);
  const [sentadilla, remo, plancha, press] = await datos
    .getRepository(EjercicioBanco)
    .save([
      { nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      { nombre: 'Remo', grupoMuscular: 'Espalda' },
      { nombre: 'Plancha', grupoMuscular: 'Abdomen' },
      { nombre: 'Press', grupoMuscular: 'Pecho' },
    ]);
  const alumnoId = usuarios.alumnoA.id;
  const rutina = await datos.getRepository(Rutina).save({
    alumnoId,
    nombre: 'Rutina de prueba',
    fechaInicio: '2026-06-01',
    fechaInicioFijada: true,
    duracionSemanas: 4,
    estadoPublicacion: 'PUBLICADA',
  });
  const [diaA, diaB] = await datos.getRepository(DiaEntrenamiento).save([
    { rutina, nombre: 'Día A', orden: 1 },
    { rutina, nombre: 'Día B', orden: 2 },
  ]);
  const [sentadillaA, remoA, planchaA, sentadillaB] = await datos
    .getRepository(EjercicioRutina)
    .save([
      { dia: diaA, orden: 1, ejercicioBancoId: sentadilla.id },
      { dia: diaA, orden: 2, ejercicioBancoId: remo.id },
      { dia: diaA, orden: 3, ejercicioBancoId: plancha.id },
      { dia: diaB, orden: 1, ejercicioBancoId: sentadilla.id },
    ]);
  const registros = app
    .select(RegistroModule)
    .get(RegistroEntrenamientoRepository, { strict: true });

  async function guardar(
    fecha: string,
    dia: DiaEntrenamiento,
    cargas: [EjercicioRutina, (number | null)[]][],
  ) {
    const ejercicios =
      dia.id === diaA.id ? [sentadillaA, remoA, planchaA] : [sentadillaB];
    const registro = RegistroEntrenamiento.crear(
      {
        alumnoId,
        diaId: dia.id,
        fecha,
        ejercicios: ejercicios.map(({ id, ejercicioBancoId }) => ({
          ejercicioRutinaId: id,
          ejercicioBancoId,
          plan: {
            semana: fecha === '2026-06-08' ? 2 : 1,
            rir: null,
            series: [],
          },
        })),
      },
      '2026-06-12',
    );
    registro.aplicarCarga(
      new Map(
        cargas.map(([{ id }, pesos]) => [
          id,
          pesos.map((peso, indice) => ({
            numero: indice + 1,
            peso,
            repeticiones: 8,
          })),
        ]),
      ),
      new Map(
        ejercicios.map(({ id, ejercicioBancoId }) => [id, ejercicioBancoId]),
      ),
    );
    await registros.guardar(registro);
  }

  // Se insertan fuera de orden y la misma sentadilla se carga en dos días de rutina.
  await guardar('2026-06-08', diaA, [[sentadillaA, [25]]]);
  await guardar('2026-06-01', diaA, [
    [sentadillaA, [15, 20]],
    [remoA, [0]],
    [planchaA, [null]],
  ]);
  await guardar('2026-06-05', diaA, [[sentadillaA, [null]]]);
  await guardar('2026-06-03', diaA, [[sentadillaA, [0]]]);
  await guardar('2026-06-01', diaB, [[sentadillaB, [22.5]]]);

  return { ...usuarios, sentadilla, remo, plancha, press };
}
