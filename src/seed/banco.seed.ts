import { EntityManager } from 'typeorm';
import { EjercicioBanco } from '../modules/banco/infrastructure/entities/ejercicio-banco.entity';

export const GRUPOS_MUSCULARES = [
  'Piernas',
  'Glúteos',
  'Pecho',
  'Espalda',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Abdominales',
] as const;

type GrupoMuscular = (typeof GRUPOS_MUSCULARES)[number];

const EJERCICIOS_POR_GRUPO: Record<GrupoMuscular, string[]> = {
  Piernas: [
    'Sentadilla',
    'Sentadilla frontal',
    'Sentadilla búlgara',
    'Sentadilla hack',
    'Sentadilla goblet',
    'Prensa 45°',
    'Estocadas',
    'Estocadas caminando',
    'Sillón de cuádriceps',
    'Camilla de isquiotibiales',
    'Isquiotibiales sentado en máquina',
    'Peso muerto rumano',
    'Peso muerto con piernas rígidas',
    'Step up al cajón',
    'Aducción en máquina',
    'Gemelos de pie',
    'Gemelos sentado',
    'Gemelos en prensa',
  ],
  Glúteos: [
    'Hip thrust con barra',
    'Hip thrust a una pierna',
    'Puente de glúteos',
    'Patada de glúteo en polea',
    'Patada de glúteo en máquina',
    'Abducción en máquina',
    'Abducción con banda',
    'Peso muerto sumo',
    'Sentadilla sumo',
    'Hiperextensión para glúteos',
  ],
  Pecho: [
    'Press de banca plano',
    'Press de banca inclinado',
    'Press de banca declinado',
    'Press plano con mancuernas',
    'Press inclinado con mancuernas',
    'Aperturas con mancuernas',
    'Aperturas inclinadas con mancuernas',
    'Cruce de poleas',
    'Peck deck',
    'Press de pecho en máquina',
    'Flexiones de brazos',
    'Fondos en paralelas',
    'Pullover con mancuerna',
  ],
  Espalda: [
    'Dominadas',
    'Dominadas supinas',
    'Dominadas asistidas en máquina',
    'Jalón al pecho',
    'Jalón al pecho agarre cerrado',
    'Remo con barra',
    'Remo con mancuerna a una mano',
    'Remo en polea baja',
    'Remo en máquina',
    'Remo en T',
    'Remo invertido',
    'Pullover en polea alta',
    'Peso muerto convencional',
    'Hiperextensiones lumbares',
    'Encogimientos de hombros con mancuernas',
  ],
  Hombros: [
    'Press militar con barra',
    'Press de hombros con mancuernas',
    'Press Arnold',
    'Press de hombros en máquina',
    'Elevaciones laterales con mancuernas',
    'Elevaciones laterales en polea',
    'Elevaciones laterales en máquina',
    'Elevaciones frontales con mancuernas',
    'Pájaros con mancuernas',
    'Vuelos posteriores en máquina',
    'Face pull',
    'Remo al mentón',
  ],
  Bíceps: [
    'Curl con barra',
    'Curl con barra Z',
    'Curl alternado con mancuernas',
    'Curl martillo',
    'Curl concentrado',
    'Curl Scott',
    'Curl en polea baja',
    'Curl inclinado con mancuernas',
    'Curl martillo en polea con soga',
    'Curl araña',
  ],
  Tríceps: [
    'Press francés',
    'Extensión de tríceps en polea con barra',
    'Extensión de tríceps en polea con soga',
    'Extensión de tríceps a una mano en polea',
    'Extensión de tríceps sobre la cabeza con mancuerna',
    'Extensión de tríceps sobre la cabeza en polea',
    'Patada de tríceps con mancuerna',
    'Press de banca agarre cerrado',
    'Fondos en banco',
    'Fondos de tríceps en máquina',
  ],
  Abdominales: [
    'Plancha',
    'Plancha lateral',
    'Crunch abdominal',
    'Crunch en polea',
    'Crunch inverso',
    'Elevación de piernas colgado',
    'Elevación de piernas acostado',
    'Rueda abdominal',
    'Russian twist',
    'Bicicleta abdominal',
    'Pallof press',
    'Dead bug',
  ],
};

export type EjercicioBancoSeed = {
  nombre: string;
  grupoMuscular: GrupoMuscular;
};

export const EJERCICIOS_BANCO: EjercicioBancoSeed[] = GRUPOS_MUSCULARES.flatMap(
  (grupoMuscular) =>
    EJERCICIOS_POR_GRUPO[grupoMuscular].map((nombre) => ({
      nombre,
      grupoMuscular,
    })),
);

/**
 * Carga el banco de ejercicios. Es idempotente: solo inserta los ejercicios
 * cuyo nombre todavía no está en el banco y nunca borra ni modifica los que
 * ya existen, para que sus ids se conserven (las rutinas los referencian).
 */
export const sembrarBanco = async (manager: EntityManager): Promise<number> => {
  const repositorio = manager.getRepository(EjercicioBanco);

  const existentes = await repositorio.find({ select: { nombre: true } });
  const nombresExistentes = new Set(existentes.map(({ nombre }) => nombre));

  const faltantes = EJERCICIOS_BANCO.filter(
    ({ nombre }) => !nombresExistentes.has(nombre),
  );

  if (faltantes.length > 0) {
    await repositorio.insert(faltantes);
  }

  return faltantes.length;
};
