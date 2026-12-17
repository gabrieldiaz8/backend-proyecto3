import { EntityManager } from 'typeorm';
import { RelojSistema } from '../modules/common/domain/reloj';
import { diasEntre, sumarDias } from '../modules/planificacion/domain/fecha-calendario';
import { RegistroEntrenamientoEntity } from '../modules/registro/infrastructure/entities/registro-entrenamiento.entity';
import { RegistroEjercicioEntity } from '../modules/registro/infrastructure/entities/registro-ejercicio.entity';
import { SerieRealizadaEntity } from '../modules/registro/infrastructure/entities/serie-realizada.entity';
import { RutinaSembrada } from './planificacion.seed';

const PESOS: Record<string, number | null> = {
  'Sentadilla': 60, 'Prensa 45°': 100, 'Peso muerto rumano': 50, 'Gemelos de pie': 30,
  'Press de banca plano': 45, 'Press militar con barra': 25,
  'Elevaciones laterales con mancuernas': 8, 'Extensión de tríceps en polea con soga': 20,
  'Jalón al pecho': 40, 'Remo en polea baja': 35, 'Curl con barra': 20, 'Face pull': 15,
  'Sentadilla goblet': 20, 'Press plano con mancuernas': 16, 'Remo en máquina': 35, 'Plancha': null,
  'Hip thrust con barra': 60, 'Press Arnold': 12, 'Curl martillo': 10,
  'Sentadilla búlgara': 12, 'Press de banca inclinado': 40,
  'Remo con mancuerna a una mano': 16, 'Crunch abdominal': null,
  'Sentadilla hack': 60, 'Camilla de isquiotibiales': 30, 'Gemelos sentado': 25,
  'Press de pecho en máquina': 35, 'Jalón al pecho agarre cerrado': 35,
  'Press de hombros con mancuernas': 12, 'Remo en T': 30,
  'Peso muerto con piernas rígidas': 40, 'Abducción en máquina': 25, 'Pallof press': 10,
};

export const sembrarRegistros = async (
  manager: EntityManager,
  rutinas: RutinaSembrada[],
): Promise<number> => {
  const hoy = new RelojSistema().hoy();
  let cantidad = 0;
  for (const [indiceRutina, rutina] of rutinas.entries()) {
    // Algunos alumnos todavía no tienen registros o tienen poca actividad.
    if (indiceRutina % 7 === 0) continue;
    const semanas = rutina.duracionSemanas === 4 ? [2, 3, 4] : [1, 2, 3];
    for (const semana of semanas) {
      for (const [indiceDia, dia] of rutina.dias.entries()) {
        const fecha = sumarDias(rutina.fechaInicio, (semana - 1) * 7 + indiceDia * 2);
        if (diasEntre(fecha, hoy) < 0) continue;
        if (indiceRutina % 4 === 0 && semana === 2 && indiceDia > 0) continue;
        const existente = await manager.findOne(RegistroEntrenamientoEntity, {
          where: { alumnoId: rutina.alumnoId, diaId: dia.id, fecha },
        });
        if (existente) continue;
        const registro = await manager.save(RegistroEntrenamientoEntity, manager.create(RegistroEntrenamientoEntity, {
          alumnoId: rutina.alumnoId, diaId: dia.id, fecha, version: 1,
          observacionGeneral: semana === 2 && indiceDia === 0 ? 'Buena sesión, mantuve la técnica.' : null,
        }));
        for (const [indiceEjercicio, ejercicio] of dia.ejercicios.entries()) {
          const series = ejercicio.series.filter((serie) => serie.semana === semana);
          const registrado = await manager.save(RegistroEjercicioEntity, manager.create(RegistroEjercicioEntity, {
            registro, ejercicioRutinaId: ejercicio.id, ejercicioBancoId: ejercicio.bancoId,
            observacion: null,
            plan: {
              semana, rir: semana % 4 === 0 || semana % 4 === 3 ? 2 : 3,
              series: series.map(({ numero, repeticiones }) => ({ numero, repeticiones })),
            },
          }));
          const base = PESOS[ejercicio.nombre] ?? null;
          await manager.insert(SerieRealizadaEntity, series.map(({ numero, repeticiones }) => ({
            ejercicio: registrado, numero,
            peso: base === null ? null : Math.max(1, base + (semana - 1) * 2.5 + (indiceRutina % 3) * 2.5),
            repeticiones: repeticiones - (numero === 3 && indiceEjercicio % 2 === 0 ? 1 : 0),
          })));
        }
        cantidad++;
      }
    }
  }
  return cantidad;
};

