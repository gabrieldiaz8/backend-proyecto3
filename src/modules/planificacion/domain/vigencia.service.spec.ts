import { DiaEntrenamiento } from './dia-entrenamiento';
import { EjercicioRutina } from './ejercicio-rutina';
import {
  FechaInicioAnteriorAHoyError,
  SuperposicionConVigenteError,
  YaTieneFuturaError,
} from './errors/vigencia.errors';
import { Rutina } from './rutina';
import { VigenciaService } from './vigencia.service';

const ALUMNO_ID = 3;
const HOY = '2026-06-15';
const DURACION_SEMANAS = 4;

const crearPublicada = (
  fechaInicio: string,
  duracionSemanas = DURACION_SEMANAS,
  id = 12,
): Rutina =>
  Rutina.reconstituir({
    id,
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina publicada',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas,
    estadoPublicacion: 'PUBLICADA',
  });

const crearBorradorConEjercicio = (): Rutina => {
  const ejercicio = EjercicioRutina.reconstituir({
    id: 31,
    ejercicioBancoId: 8,
    orden: 1,
    descansoSegundos: null,
    indicaciones: null,
    eliminado: false,
  });
  const dia = DiaEntrenamiento.reconstituir({
    id: 5,
    nombre: 'Día 1',
    orden: 1,
    eliminado: false,
    ejercicios: [ejercicio],
  });

  return Rutina.reconstituir({
    id: 20,
    alumnoId: ALUMNO_ID,
    nombre: 'Rutina borrador',
    descripcion: null,
    fechaInicio: null,
    fechaInicioFijada: false,
    duracionSemanas: DURACION_SEMANAS,
    estadoPublicacion: 'BORRADOR',
    dias: [dia],
  });
};

describe('VigenciaService', () => {
  const servicio = new VigenciaService();

  describe('proponerFechaInicio', () => {
    it('US-09: propone hoy si el alumno no tiene rutinas publicadas', () => {
      expect(servicio.proponerFechaInicio([], HOY)).toBe(HOY);
    });

    it('US-09: propone el día posterior al fin de la última rutina', () => {
      const rutinas = [
        crearPublicada('2026-04-01', 2),
        crearPublicada('2026-06-01'),
      ];

      expect(servicio.proponerFechaInicio(rutinas, HOY)).toBe('2026-06-29');
    });

    it('US-09: no propone una fecha anterior a hoy', () => {
      const rutinas = [crearPublicada('2026-05-01', 1)];

      expect(servicio.proponerFechaInicio(rutinas, HOY)).toBe(HOY);
    });

    it('US-09: ignora borradores al proponer la fecha', () => {
      const borrador = crearBorradorConEjercicio();
      const rutinaPublicada = crearPublicada('2026-06-01');

      expect(
        servicio.proponerFechaInicio([borrador, rutinaPublicada], HOY),
      ).toBe('2026-06-29');
    });
  });

  describe('publicar', () => {
    it('US-09: publica con fecha propuesta y la marca como no fijada', () => {
      const borrador = crearBorradorConEjercicio();
      const vigente = crearPublicada('2026-06-01');

      const publicada = servicio.publicar(borrador, [vigente], undefined, HOY);

      expect(publicada.estadoPublicacion).toBe('PUBLICADA');
      expect(publicada.fechaInicio).toBe('2026-06-29');
      expect(publicada.fechaInicioFijada).toBe(false);
    });

    it('US-09: conserva la fecha fijada por el entrenador', () => {
      const borrador = crearBorradorConEjercicio();

      const publicada = servicio.publicar(borrador, [], '2026-06-20', HOY);

      expect(publicada.fechaInicio).toBe('2026-06-20');
      expect(publicada.fechaInicioFijada).toBe(true);
    });

    it('US-09: rechaza una fecha de inicio anterior a hoy', () => {
      expect(() =>
        servicio.publicar(crearBorradorConEjercicio(), [], '2026-06-14', HOY),
      ).toThrow(FechaInicioAnteriorAHoyError);
    });

    it('US-09: rechaza publicar si ya existe una rutina futura', () => {
      const futura = crearPublicada('2026-06-20');

      expect(() =>
        servicio.publicar(
          crearBorradorConEjercicio(),
          [futura],
          '2026-07-20',
          HOY,
        ),
      ).toThrow(YaTieneFuturaError);
    });

    it('US-09: rechaza una fecha que se superpone con la rutina vigente', () => {
      const vigente = crearPublicada('2026-06-01');

      expect(() =>
        servicio.publicar(
          crearBorradorConEjercicio(),
          [vigente],
          '2026-06-28',
          HOY,
        ),
      ).toThrow(SuperposicionConVigenteError);
    });
  });

  describe('cambiarFechaInicio', () => {
    it('US-10: permite mover la futura después del fin de la vigente', () => {
      const vigente = crearPublicada('2026-06-01');
      const futura = crearPublicada('2026-06-29', DURACION_SEMANAS, 13);

      const modificada = servicio.cambiarFechaInicio(
        futura,
        [vigente, futura],
        '2026-07-01',
        HOY,
      );

      expect(modificada.fechaInicio).toBe('2026-07-01');
      expect(modificada.fechaInicioFijada).toBe(true);
    });

    it('US-10: rechaza mover la futura a un día que se superpone con la vigente', () => {
      const vigente = crearPublicada('2026-06-01');
      const futura = crearPublicada('2026-06-29', DURACION_SEMANAS, 13);

      expect(() =>
        servicio.cambiarFechaInicio(
          futura,
          [vigente, futura],
          '2026-06-20',
          HOY,
        ),
      ).toThrow(SuperposicionConVigenteError);
    });
  });
});
