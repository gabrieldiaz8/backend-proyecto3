import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { EjercicioBanco } from '../../src/modules/banco/infrastructure/entities/ejercicio-banco.entity';
import { Reloj } from '../../src/modules/common/domain/reloj';
import { Alumno } from '../../src/modules/identidad/infrastructure/entities/alumno.entity';
import { Cuenta } from '../../src/modules/identidad/infrastructure/entities/cuenta.entity';
import { Entrenador } from '../../src/modules/identidad/infrastructure/entities/entrenador.entity';
import { HashService } from '../../src/modules/identidad/infrastructure/security/hash.service';
import type { DiaEntrenamiento } from '../../src/modules/planificacion/domain/dia-entrenamiento';
import { sumarDias } from '../../src/modules/planificacion/domain/fecha-calendario';
import { Rutina } from '../../src/modules/planificacion/domain/rutina';
import { RutinaRepository } from '../../src/modules/planificacion/domain/rutina.repository';
import { PlanificacionModule } from '../../src/modules/planificacion/planificacion.module';
import { RegistroEntrenamientoRepository } from '../../src/modules/registro/domain/registro-entrenamiento.repository';
import { RegistroEntrenamiento } from '../../src/modules/registro/domain/registro-entrenamiento';
import type { DatosSerieRealizada } from '../../src/modules/registro/domain/serie-realizada';
import { RegistroModule } from '../../src/modules/registro/registro.module';

async function prepararUsuarios(app: INestApplication<App>, datos: DataSource) {
  const entrenadores = datos.getRepository(Entrenador);
  const [entrenadorA, entrenadorB] = await entrenadores.save([
    { nombre: 'Entrenador A', apellido: 'Prueba' },
    { nombre: 'Entrenador B', apellido: 'Prueba' },
  ]);
  const [alumnoA, alumnoB, alumnoCorreccion] = await datos
    .getRepository(Alumno)
    .save([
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
      {
        nombre: 'Alumno Corrección',
        apellido: 'Prueba',
        dni: '90000003',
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
    const email = alias + '@historial.example';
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
    alumnoCorreccionId: alumnoCorreccion.id,
    tokens: {
      alumnoA: await ingresar('alumno-a', null, alumnoA),
      alumnoB: await ingresar('alumno-b', null, alumnoB),
      alumnoCorreccion: await ingresar(
        'alumno-correccion',
        null,
        alumnoCorreccion,
      ),
      entrenadorA: await ingresar('entrenador-a', entrenadorA, null),
      entrenadorB: await ingresar('entrenador-b', entrenadorB, null),
    },
  };
}

function idGuardado({ id }: { id: number | null }): number {
  if (id === null)
    throw new Error('El dato de prueba todavía no tiene identidad persistida.');
  return id;
}

export async function prepararFixturesHistorial(app: INestApplication<App>) {
  const datos = app.get(DataSource);
  const usuarios = await prepararUsuarios(app, datos);
  const hoy = app.get(Reloj).hoy();
  const rutinas = app
    .select(PlanificacionModule)
    .get(RutinaRepository, { strict: true });
  const registros = app
    .select(RegistroModule)
    .get(RegistroEntrenamientoRepository, { strict: true });
  const [sentadilla, remo, press] = await datos
    .getRepository(EjercicioBanco)
    .save([
      { nombre: 'Sentadilla', grupoMuscular: 'Piernas' },
      { nombre: 'Remo', grupoMuscular: 'Espalda' },
      { nombre: 'Press', grupoMuscular: 'Pecho' },
    ]);

  async function crearRutina(
    nombre: string,
    inicio: string,
    dias: { nombre: string; ejercicios: number[] }[],
    alumnoId = usuarios.alumnoAId,
  ) {
    const borrador = Rutina.crearBorrador({
      alumnoId,
      nombre,
      duracionSemanas: 4,
    });
    for (const dia of dias) borrador.agregarDia(dia.nombre, inicio);
    const guardada = await rutinas.guardar(borrador);
    for (const [orden, dia] of dias.entries()) {
      for (const ejercicioBancoId of dia.ejercicios) {
        guardada.agregarEjercicio(
          idGuardado(guardada.dias[orden]),
          { ejercicioBancoId },
          inicio,
        );
      }
    }
    return rutinas.guardar(guardada.publicar(inicio, true));
  }

  async function guardarRegistro(
    rutina: Rutina,
    dia: DiaEntrenamiento,
    fecha: string,
    cargas: ReadonlyMap<number, readonly DatosSerieRealizada[]>,
    observacionGeneral?: string,
  ) {
    const semana = rutina.semanaDe(fecha);
    if (semana === null || rutina.situacion(fecha) !== 'VIGENTE') {
      throw new Error(
        'La fecha del registro de prueba queda fuera de la vigencia.',
      );
    }
    const ejercicios = dia.ejercicios.map((ejercicio) => ({
      ejercicioRutinaId: idGuardado(ejercicio),
      ejercicioBancoId: ejercicio.ejercicioBancoId,
      plan: {
        semana,
        rir: rutina.rirDeSemana(semana),
        series: ejercicio.seriesDeSemana(semana),
      },
    }));
    const registro = RegistroEntrenamiento.crear(
      {
        alumnoId: usuarios.alumnoAId,
        diaId: idGuardado(dia),
        fecha,
        observacionGeneral,
        ejercicios,
      },
      hoy,
    );
    const activos = new Map(
      ejercicios.map(({ ejercicioRutinaId, ejercicioBancoId }) => [
        ejercicioRutinaId,
        ejercicioBancoId,
      ]),
    );
    if (registro.aplicarCarga(cargas, activos).length > 0) {
      throw new Error(
        'La carga de prueba apunta a un ejercicio ajeno al día de entrenamiento.',
      );
    }
    return registros.guardar(registro);
  }

  const vigente = await crearRutina('Fuerza vigente', sumarDias(hoy, -12), [
    { nombre: 'Fuerza', ejercicios: [sentadilla.id, remo.id] },
    { nombre: 'Circuito', ejercicios: [press.id] },
  ]);
  const anterior = await crearRutina('Base finalizada', sumarDias(hoy, -70), [
    { nombre: 'Base', ejercicios: [press.id] },
  ]);
  const [diaFuerza, diaCircuito] = vigente.dias;
  const [sentadillaPlanificada, remoPlanificado] = diaFuerza.ejercicios;
  const sentadillaRutinaId = idGuardado(sentadillaPlanificada);
  const remoRutinaId = idGuardado(remoPlanificado);
  vigente.configurarRir(2, 2, hoy);
  vigente.configurarSeries(sentadillaRutinaId, 2, [10, 10], hoy);
  vigente.configurarSeries(remoRutinaId, 2, [12], hoy);
  const planOriginal = await rutinas.guardar(vigente);
  const [fuerzaPlanificada, circuitoPlanificado] = planOriginal.dias;

  const fechaReciente = sumarDias(hoy, -1);
  const fechaEmpate = sumarDias(hoy, -3);
  const fechaAnterior = sumarDias(hoy, -64);
  const serieSimple = [{ numero: 1, peso: 12, repeticiones: 8 }];

  // La inserción no sigue el orden del historial: la fecha más reciente obtiene el menor id.
  const reciente = await guardarRegistro(
    planOriginal,
    fuerzaPlanificada,
    fechaReciente,
    new Map([[sentadillaRutinaId, serieSimple]]),
  );
  const historico = await guardarRegistro(
    anterior,
    anterior.dias[0],
    fechaAnterior,
    new Map([[idGuardado(anterior.dias[0].ejercicios[0]), serieSimple]]),
  );
  const fuerza = await guardarRegistro(
    planOriginal,
    fuerzaPlanificada,
    fechaEmpate,
    new Map([
      [
        sentadillaRutinaId,
        [
          { numero: 1, peso: 0, repeticiones: null },
          { numero: 2, peso: null, repeticiones: 7 },
          { numero: 3, peso: 22.5, repeticiones: 8 },
        ],
      ],
      [remoRutinaId, [{ numero: 1, peso: 10, repeticiones: 9 }]],
    ]),
    'Entrenamiento sin molestias.',
  );
  const circuito = await guardarRegistro(
    planOriginal,
    circuitoPlanificado,
    fechaEmpate,
    new Map([[idGuardado(diaCircuito.ejercicios[0]), serieSimple]]),
  );

  // Reconstituir la versión persistida permite incorporar una observación sin
  // cambiar el plan copiado. El repositorio aplica la corrección versionada.
  const { registro, version } = fuerza;
  await registros.guardar(
    RegistroEntrenamiento.reconstituir({
      id: registro.id,
      alumnoId: registro.alumnoId,
      diaId: registro.diaId,
      fecha: registro.fecha.valor,
      observacionGeneral: registro.observacionGeneral,
      ejercicios: registro.ejercicios.map((ejercicio) => ({
        ...ejercicio,
        observacion:
          ejercicio.ejercicioRutinaId === sentadillaRutinaId
            ? 'Controlar la bajada.'
            : ejercicio.observacion,
      })),
    }),
    version,
  );

  planOriginal.configurarRir(2, 4, hoy);
  planOriginal.configurarSeries(sentadillaRutinaId, 2, [6], hoy);
  planOriginal.quitarEjercicio(remoRutinaId, hoy);
  planOriginal.modificarDia(
    idGuardado(diaCircuito),
    { nombre: 'Circuito retirado' },
    hoy,
  );
  planOriginal.quitarDia(idGuardado(diaCircuito), hoy);
  await rutinas.guardar(planOriginal);
  const rutinaActual = await rutinas.buscarPorId(planOriginal.id);
  if (!rutinaActual)
    throw new Error('No se pudo volver a leer la rutina de prueba.');

  // La corrección usa un alumno sin registros para aislar su fecha y su plan.
  const rutinaCorreccion = await crearRutina(
    'Rutina de corrección',
    hoy,
    [{ nombre: 'Fuerza', ejercicios: [sentadilla.id] }],
    usuarios.alumnoCorreccionId,
  );
  const diaCorreccion = rutinaCorreccion.dias[0];
  const ejercicioCorreccionId = idGuardado(diaCorreccion.ejercicios[0]);
  rutinaCorreccion.configurarRir(1, 2, hoy);
  rutinaCorreccion.configurarSeries(ejercicioCorreccionId, 1, [10, 8], hoy);
  await rutinas.guardar(rutinaCorreccion);

  return {
    ...usuarios,
    hoy,
    anterior,
    rutinaActual,
    sentadillaId: sentadilla.id,
    remoId: remo.id,
    diaFuerzaId: idGuardado(diaFuerza),
    diaCircuitoId: idGuardado(diaCircuito),
    sentadillaRutinaId,
    remoRutinaId,
    reciente: { id: reciente.registro.id, fecha: fechaReciente },
    historico: { id: historico.registro.id, fecha: fechaAnterior },
    fuerza: { id: fuerza.registro.id, fecha: fechaEmpate },
    circuito: { id: circuito.registro.id, fecha: fechaEmpate },
    correccion: {
      rutinaId: rutinaCorreccion.id,
      diaId: idGuardado(diaCorreccion),
      ejercicioRutinaId: ejercicioCorreccionId,
    },
  };
}
