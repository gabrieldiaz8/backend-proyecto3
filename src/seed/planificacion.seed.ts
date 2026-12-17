import { EntityManager } from 'typeorm';
import { EjercicioBanco } from '../modules/banco/infrastructure/entities/ejercicio-banco.entity';
import { Alumno } from '../modules/identidad/infrastructure/entities/alumno.entity';
import { RelojSistema } from '../modules/common/domain/reloj';
import { sumarDias } from '../modules/planificacion/domain/fecha-calendario';
import { DiaEntrenamiento } from '../modules/planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../modules/planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../modules/planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../modules/planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../modules/planificacion/infrastructure/entities/serie-planificada.entity';
import { ENTRENADORES } from './identidad.seed';

type DiaModelo = { nombre: string; ejercicios: string[] };

const MODELOS: DiaModelo[][] = [
  [
    { nombre: 'Tren inferior', ejercicios: ['Sentadilla', 'Prensa 45°', 'Peso muerto rumano', 'Gemelos de pie'] },
    { nombre: 'Empuje', ejercicios: ['Press de banca plano', 'Press militar con barra', 'Elevaciones laterales con mancuernas', 'Extensión de tríceps en polea con soga'] },
    { nombre: 'Tirón', ejercicios: ['Jalón al pecho', 'Remo en polea baja', 'Curl con barra', 'Face pull'] },
  ],
  [
    { nombre: 'Cuerpo completo A', ejercicios: ['Sentadilla goblet', 'Press plano con mancuernas', 'Remo en máquina', 'Plancha'] },
    { nombre: 'Cuerpo completo B', ejercicios: ['Hip thrust con barra', 'Jalón al pecho', 'Press Arnold', 'Curl martillo'] },
    { nombre: 'Cuerpo completo C', ejercicios: ['Sentadilla búlgara', 'Press de banca inclinado', 'Remo con mancuerna a una mano', 'Crunch abdominal'] },
  ],
  [
    { nombre: 'Piernas y glúteos', ejercicios: ['Sentadilla hack', 'Hip thrust con barra', 'Camilla de isquiotibiales', 'Gemelos sentado'] },
    { nombre: 'Torso', ejercicios: ['Press de pecho en máquina', 'Jalón al pecho agarre cerrado', 'Press de hombros con mancuernas', 'Remo en T'] },
    { nombre: 'Piernas y abdomen', ejercicios: ['Prensa 45°', 'Peso muerto con piernas rígidas', 'Abducción en máquina', 'Pallof press'] },
  ],
];

export interface RutinaSembrada {
  alumnoId: number;
  fechaInicio: string;
  duracionSemanas: number;
  dias: {
    id: number;
    ejercicios: { id: number; bancoId: number; nombre: string; series: { semana: number; numero: number; repeticiones: number }[] }[];
  }[];
}

const MARCA = '[Demo] ';

const lunesActual = (hoy: string): string => {
  const dia = new Date(hoy + 'T00:00:00Z').getUTCDay();
  return sumarDias(hoy, -((dia + 6) % 7));
};

const crearRutina = async (
  manager: EntityManager,
  banco: Map<string, number>,
  alumnoId: number,
  nombre: string,
  fechaInicio: string | null,
  duracionSemanas: number,
  modelo: DiaModelo[],
): Promise<RutinaSembrada> => {
  const rutina = await manager.save(Rutina, manager.create(Rutina, {
    alumnoId,
    nombre: MARCA + nombre,
    descripcion: 'Plan de entrenamiento de demostración con trabajo de fuerza y técnica.',
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas,
    estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
  }));

  const resultado: RutinaSembrada = { alumnoId, fechaInicio: fechaInicio ?? '', duracionSemanas, dias: [] };
  for (const [indiceDia, datosDia] of modelo.entries()) {
    const dia = await manager.save(DiaEntrenamiento, manager.create(DiaEntrenamiento, {
      rutina, nombre: datosDia.nombre, orden: indiceDia + 1, eliminado: false,
    }));
    const diaSembrado: RutinaSembrada['dias'][number] = { id: dia.id, ejercicios: [] };
    for (const [indice, nombreEjercicio] of datosDia.ejercicios.entries()) {
      const bancoId = banco.get(nombreEjercicio);
      if (bancoId === undefined) throw new Error('Falta el ejercicio del banco: ' + nombreEjercicio);
      const ejercicio = await manager.save(EjercicioRutina, manager.create(EjercicioRutina, {
        dia, ejercicioBancoId: bancoId, orden: indice + 1,
        descansoSegundos: indice === 0 ? 120 : 90, indicaciones: null, eliminado: false,
      }));
      const series: RutinaSembrada['dias'][number]['ejercicios'][number]['series'] = [];
      for (let semana = 1; semana <= duracionSemanas; semana++) {
        for (let numero = 1; numero <= 3; numero++) {
          series.push({ semana, numero, repeticiones: semana % 4 === 0 ? 8 : semana % 4 === 3 ? 10 : 12 });
        }
      }
      await manager.insert(SeriePlanificada, series.map((serie) => ({ ...serie, ejercicio })));
      diaSembrado.ejercicios.push({ id: ejercicio.id, bancoId, nombre: nombreEjercicio, series });
    }
    resultado.dias.push(diaSembrado);
  }
  if (fechaInicio !== null) {
    await manager.insert(SemanaRutina, Array.from({ length: duracionSemanas }, (_, indice) => ({
      rutina, numero: indice + 1, rir: indice % 4 < 2 ? 3 : 2,
    })));
  }
  return resultado;
};

// Solo crea planes para los alumnos identificados por el listado de la semilla.
// Si ya tienen rutinas publicadas o de demo, conserva su estado y sus fechas.
export const sembrarPlanificacion = async (manager: EntityManager): Promise<RutinaSembrada[]> => {
  const ejercicios = await manager.find(EjercicioBanco);
  const banco = new Map(ejercicios.map(({ nombre, id }) => [nombre, id]));
  const hoy = new RelojSistema().hoy();
  const inicioActual = sumarDias(lunesActual(hoy), -14);
  const inicioAnterior = sumarDias(inicioActual, -28);
  const inicioFuturo = sumarDias(inicioActual, 56);
  const creadas: RutinaSembrada[] = [];
  const datosAlumnos = ENTRENADORES.flatMap(({ alumnos }) => alumnos);

  for (const [indice, datos] of datosAlumnos.entries()) {
    const alumno = await manager.findOne(Alumno, { where: { dni: datos.dni } });
    if (!alumno || alumno.nombre !== datos.nombre || alumno.apellido !== datos.apellido) {
      throw new Error('El DNI de la semilla no coincide con el alumno esperado: ' + datos.dni);
    }
    const existentes = await manager.find(Rutina, { where: { alumnoId: alumno.id } });
    if (existentes.some((r) => r.estadoPublicacion === 'PUBLICADA' || r.nombre.startsWith(MARCA))) {
      console.log('Planificación conservada para ' + datos.nombre + ' ' + datos.apellido + '.');
      continue;
    }
    const modelo = MODELOS[indice % MODELOS.length];
    creadas.push(await crearRutina(manager, banco, alumno.id, 'Base de fuerza', inicioAnterior, 4, modelo));
    creadas.push(await crearRutina(manager, banco, alumno.id, 'Bloque de entrenamiento', inicioActual, 8, modelo));
    if (indice % 2 === 0) {
      await crearRutina(manager, banco, alumno.id, 'Próximo bloque', inicioFuturo, 6, MODELOS[(indice + 1) % MODELOS.length]);
    }
    if (indice % 3 === 0) {
      await crearRutina(manager, banco, alumno.id, 'Propuesta de rutina', null, 4, modelo.slice(0, 2));
    }
  }
  return creadas;
};

