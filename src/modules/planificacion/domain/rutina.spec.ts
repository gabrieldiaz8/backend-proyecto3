import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { DiaEntrenamiento } from './dia-entrenamiento';
import { EjercicioRutina } from './ejercicio-rutina';
import {
  DescripcionRutinaInvalida,
  DuracionRutinaInvalida,
  MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_INVALIDA,
  MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
  MENSAJE_NOMBRE_RUTINA_REQUERIDO,
  MENSAJE_RUTINA_FINALIZADA,
  MENSAJE_RUTINA_SIN_EJERCICIOS,
  mensajeAcortamientoConRegistros,
  NombreRutinaInvalido,
  RutinaFinalizada,
  RutinaNoSePuedeAcortarPorRegistros,
  RutinaNoEsFutura,
  RutinaNoEsBorrador,
  RutinaNoSePuedeEliminar,
  RutinaSinEjercicios,
} from './errors/rutina.errors';
import { FechaInicioAnteriorAHoyError } from './errors/vigencia.errors';
import { Rutina } from './rutina';

const ALUMNO_ID = 3;
const DURACION_VALIDA = 4;

const crearRutina = (cambios: Record<string, unknown> = {}): Rutina =>
  Rutina.crearBorrador({
    alumnoId: ALUMNO_ID,
    nombre: 'Hipertrofia 1',
    descripcion: 'opcional',
    duracionSemanas: DURACION_VALIDA,
    ...cambios,
  });

const crearPublicada = (
  fechaInicio: string,
  duracionSemanas = DURACION_VALIDA,
): Rutina =>
  Rutina.reconstituir({
    id: 12,
    alumnoId: ALUMNO_ID,
    nombre: 'Hipertrofia 1',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas,
    estadoPublicacion: 'PUBLICADA',
  });

const crearBorradorConEjercicio = (
  opciones: { diaEliminado?: boolean; ejercicioEliminado?: boolean } = {},
): Rutina => {
  const ejercicio = EjercicioRutina.reconstituir({
    id: 31,
    ejercicioBancoId: 8,
    orden: 1,
    descansoSegundos: null,
    indicaciones: null,
    eliminado: opciones.ejercicioEliminado ?? false,
  });
  const dia = DiaEntrenamiento.reconstituir({
    id: 5,
    nombre: 'Día 1',
    orden: 1,
    eliminado: opciones.diaEliminado ?? false,
    ejercicios: [ejercicio],
  });

  return Rutina.reconstituir({
    id: 12,
    alumnoId: ALUMNO_ID,
    nombre: 'Hipertrofia 1',
    descripcion: 'opcional',
    fechaInicio: null,
    fechaInicioFijada: false,
    duracionSemanas: DURACION_VALIDA,
    estadoPublicacion: 'BORRADOR',
    dias: [dia],
  });
};

const capturarError = (fn: () => unknown): DomainError => {
  try {
    fn();
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

describe('Rutina', () => {
  describe('modificarDatos', () => {
    it('US-10: modifica nombre y descripción sin cambiar la rutina original', () => {
      const original = crearPublicada('2026-06-20');

      const modificada = original.modificarDatos(
        { nombre: '  Fuerza  ', descripcion: '  Bloque 2  ' },
        '2026-06-15',
      );

      expect(modificada.nombre.valor).toBe('Fuerza');
      expect(modificada.descripcion?.valor).toBe('Bloque 2');
      expect(original.nombre.valor).toBe('Hipertrofia 1');
      expect(original.descripcion).toBeNull();
    });

    it('US-10: no permite editar una rutina finalizada', () => {
      expect(() =>
        crearPublicada('2026-05-01').modificarDatos(
          { nombre: 'Nueva' },
          '2026-06-15',
        ),
      ).toThrow(RutinaFinalizada);
    });
  });

  describe('asegurarEliminable', () => {
    it('US-23: permite eliminar un borrador', () => {
      expect(() => crearRutina().asegurarEliminable()).not.toThrow();
    });

    it.each([
      ['futura', '2026-06-20'],
      ['vigente', '2026-06-01'],
      ['finalizada', '2026-05-01'],
    ])(
      'US-23: rechaza eliminar una rutina publicada %s',
      (_situacion, inicio) => {
        const error = capturarError(() =>
          crearPublicada(inicio).asegurarEliminable(),
        );

        expect(error).toBeInstanceOf(RutinaNoSePuedeEliminar);
        expect(error.message).toBe(
          'Solo se puede eliminar una rutina en borrador.',
        );
      },
    );
  });

  describe('cambiarDuracion', () => {
    it('US-10: alarga la rutina y conserva sus datos y la fecha de inicio', () => {
      const original = crearPublicada('2026-06-01');

      const modificada = original.cambiarDuracion(6, null, '2026-06-10');

      expect(modificada.duracionSemanas.valor).toBe(6);
      expect(modificada.fechaInicio).toBe('2026-06-01');
      expect(modificada.fechaFin()).toBe('2026-07-12');
      expect(original.duracionSemanas.valor).toBe(4);
    });

    it('US-10: permite acortar hasta la última semana con registros', () => {
      const original = crearPublicada('2026-06-01');

      const modificada = original.cambiarDuracion(
        3,
        '2026-06-15',
        '2026-06-20',
      );

      expect(modificada.duracionSemanas.valor).toBe(3);
      expect(modificada.fechaFin()).toBe('2026-06-21');
      expect(original.duracionSemanas.valor).toBe(4);
    });

    it('US-10: rechaza acortar por debajo de la última semana con registros', () => {
      const error = capturarError(() =>
        crearPublicada('2026-06-01').cambiarDuracion(
          3,
          '2026-06-22',
          '2026-06-20',
        ),
      );

      expect(error).toBeInstanceOf(RutinaNoSePuedeAcortarPorRegistros);
      expect(error.message).toBe(mensajeAcortamientoConRegistros(4));
    });

    it('US-10: rechaza cambiar la duración de una rutina finalizada', () => {
      expect(() =>
        crearPublicada('2026-05-01').cambiarDuracion(5, null, '2026-06-15'),
      ).toThrow(RutinaFinalizada);
    });
  });

  describe('cambiarFechaInicio', () => {
    it('US-10: permite cambiar la fecha de una futura y la marca como fijada', () => {
      const futura = crearPublicada('2026-06-20');

      const modificada = futura.cambiarFechaInicio('2026-06-25', '2026-06-15');

      expect(modificada.fechaInicio).toBe('2026-06-25');
      expect(modificada.fechaInicioFijada).toBe(true);
      expect(futura.fechaInicio).toBe('2026-06-20');
    });

    it('US-10: solo permite cambiar la fecha de una rutina futura', () => {
      expect(() =>
        crearPublicada('2026-06-01').cambiarFechaInicio(
          '2026-06-25',
          '2026-06-15',
        ),
      ).toThrow(RutinaNoEsFutura);
    });

    it('US-10: rechaza una fecha de inicio anterior a hoy', () => {
      expect(() =>
        crearPublicada('2026-06-20').cambiarFechaInicio(
          '2026-06-14',
          '2026-06-15',
        ),
      ).toThrow(FechaInicioAnteriorAHoyError);
    });
  });

  describe('recalcularFechaInicio', () => {
    it('US-11: actualiza la fecha automática sin marcarla como fijada', () => {
      const futura = crearPublicada('2026-06-20');

      const reajustada = futura.recalcularFechaInicio(
        '2026-06-29',
        '2026-06-15',
      );

      expect(reajustada.fechaInicio).toBe('2026-06-29');
      expect(reajustada.fechaInicioFijada).toBe(false);
      expect(futura.fechaInicio).toBe('2026-06-20');
    });

    it('US-11: no recalcula una rutina que ya no es futura', () => {
      expect(() =>
        crearPublicada('2026-06-01').recalcularFechaInicio(
          '2026-06-29',
          '2026-06-15',
        ),
      ).toThrow(RutinaNoEsFutura);
    });
  });

  describe('publicar', () => {
    it.each([true, false])(
      'US-09: publica el borrador y conserva si la fecha fue fijada (%s)',
      (fechaInicioFijada) => {
        const borrador = crearBorradorConEjercicio();

        const publicada = borrador.publicar('2026-12-08', fechaInicioFijada);

        expect(publicada.id).toBe(12);
        expect(publicada.estadoPublicacion).toBe('PUBLICADA');
        expect(publicada.fechaInicio).toBe('2026-12-08');
        expect(publicada.fechaInicioFijada).toBe(fechaInicioFijada);
        expect(publicada.dias).toHaveLength(1);
        expect(publicada.dias[0].ejercicios).toHaveLength(1);
        expect(borrador.estadoPublicacion).toBe('BORRADOR');
        expect(borrador.fechaInicio).toBeNull();
      },
    );

    it('US-09: no cuenta ejercicios eliminados lógicamente', () => {
      const borrador = crearBorradorConEjercicio({
        ejercicioEliminado: true,
      });

      const error = capturarError(() => borrador.publicar('2026-12-08', false));

      expect(error).toBeInstanceOf(RutinaSinEjercicios);
      expect(error.message).toBe(MENSAJE_RUTINA_SIN_EJERCICIOS);
    });

    it('US-09: no cuenta ejercicios de días eliminados lógicamente', () => {
      const borrador = crearBorradorConEjercicio({ diaEliminado: true });

      const error = capturarError(() => borrador.publicar('2026-12-08', false));

      expect(error).toBeInstanceOf(RutinaSinEjercicios);
      expect(error.message).toBe(MENSAJE_RUTINA_SIN_EJERCICIOS);
    });

    it('US-09: rechaza publicar una rutina sin ejercicios activos', () => {
      const error = capturarError(() =>
        crearRutina().publicar('2026-12-08', false),
      );

      expect(error).toBeInstanceOf(RutinaSinEjercicios);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(MENSAJE_RUTINA_SIN_EJERCICIOS);
    });

    it('US-09: solo permite publicar borradores', () => {
      const error = capturarError(() =>
        crearPublicada('2026-12-01').publicar('2026-12-08', false),
      );

      expect(error).toBeInstanceOf(RutinaNoEsBorrador);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(ERROR_VALIDACION_POR_DEFECTO);
    });
  });

  describe('crearBorrador', () => {
    it('US-05: crea un borrador válido, sin fechas y con estado BORRADOR', () => {
      const rutina = crearRutina();

      expect(rutina.id).toBeNull();
      expect(rutina.alumnoId).toBe(ALUMNO_ID);
      expect(rutina.nombre.valor).toBe('Hipertrofia 1');
      expect(rutina.descripcion?.valor).toBe('opcional');
      expect(rutina.fechaInicio).toBeNull();
      expect(rutina.fechaInicioFijada).toBe(false);
      expect(rutina.duracionSemanas.valor).toBe(DURACION_VALIDA);
      expect(rutina.estadoPublicacion).toBe('BORRADOR');
    });

    it('US-05: aplica trim al nombre y a la descripción', () => {
      const rutina = crearRutina({
        nombre: '  Hipertrofia 1  ',
        descripcion: '  opcional  ',
      });

      expect(rutina.nombre.valor).toBe('Hipertrofia 1');
      expect(rutina.descripcion?.valor).toBe('opcional');
    });
  });

  describe('reconstituir', () => {
    it('US-05: rearma una rutina guardada con todos sus datos', () => {
      const rutina = Rutina.reconstituir({
        id: 12,
        alumnoId: ALUMNO_ID,
        nombre: 'Hipertrofia 1',
        descripcion: null,
        fechaInicio: '2026-12-01',
        fechaInicioFijada: true,
        duracionSemanas: DURACION_VALIDA,
        estadoPublicacion: 'PUBLICADA',
      });

      expect(rutina).toBeInstanceOf(Rutina);
      expect(rutina.id).toBe(12);
      expect(rutina.alumnoId).toBe(ALUMNO_ID);
      expect(rutina.nombre.valor).toBe('Hipertrofia 1');
      expect(rutina.descripcion).toBeNull();
      expect(rutina.fechaInicio).toBe('2026-12-01');
      expect(rutina.fechaInicioFijada).toBe(true);
      expect(rutina.duracionSemanas.valor).toBe(DURACION_VALIDA);
      expect(rutina.estadoPublicacion).toBe('PUBLICADA');
    });

    it.each([
      ['un borrador con fecha de inicio', 'BORRADOR', '2026-12-01'],
      ['una publicada sin fecha de inicio', 'PUBLICADA', null],
    ] as const)(
      'US-06: rechaza %s',
      (_caso, estadoPublicacion, fechaInicio) => {
        expect(() =>
          Rutina.reconstituir({
            id: 12,
            alumnoId: ALUMNO_ID,
            nombre: 'Hipertrofia 1',
            descripcion: null,
            fechaInicio,
            fechaInicioFijada: false,
            duracionSemanas: DURACION_VALIDA,
            estadoPublicacion,
          }),
        ).toThrow('Rutina inválida');
      },
    );
  });

  describe('fechaFin', () => {
    it.each([
      ['el ejemplo del contrato', '2026-12-01', 4, '2026-12-28'],
      ['una sola semana', '2026-12-01', 1, '2026-12-07'],
      ['un cambio de año', '2026-12-15', 4, '2027-01-11'],
      ['un año bisiesto', '2028-02-26', 1, '2028-03-03'],
      ['la duración máxima', '2026-01-01', 52, '2026-12-30'],
    ])(
      'US-06: calcula la fecha de fin con %s',
      (_caso, fechaInicio, duracionSemanas, esperada) => {
        expect(crearPublicada(fechaInicio, duracionSemanas).fechaFin()).toBe(
          esperada,
        );
      },
    );

    it('US-06: un borrador no tiene fecha de fin', () => {
      expect(crearRutina().fechaFin()).toBeNull();
    });
  });

  describe('situacion', () => {
    it.each([
      ['la fecha anterior al inicio', '2026-11-30', 'FUTURA'],
      ['la fecha de inicio', '2026-12-01', 'VIGENTE'],
      ['la fecha de fin', '2026-12-28', 'VIGENTE'],
      ['la fecha posterior al fin', '2026-12-29', 'FINALIZADA'],
    ])('US-06: en %s (%s) está %s', (_caso, hoy, esperada) => {
      expect(crearPublicada('2026-12-01').situacion(hoy)).toBe(esperada);
    });

    it('US-06: un borrador siempre está en BORRADOR', () => {
      expect(crearRutina().situacion('2026-12-01')).toBe('BORRADOR');
    });
  });

  describe('semanaDe', () => {
    it.each([
      ['2026-12-01', 1],
      ['2026-12-07', 1],
      ['2026-12-08', 2],
      ['2026-12-28', 4],
    ])('US-06: la fecha %s corresponde a la semana %i', (fecha, semana) => {
      expect(crearPublicada('2026-12-01').semanaDe(fecha)).toBe(semana);
    });

    it('US-06: un borrador no tiene semana para una fecha', () => {
      expect(crearRutina().semanaDe('2026-12-01')).toBeNull();
    });
  });

  describe('asegurarEditable', () => {
    it('US-06: rechaza una rutina finalizada con el mensaje del contrato', () => {
      const error = capturarError(() =>
        crearPublicada('2026-12-01').asegurarEditable('2026-12-29'),
      );

      expect(error).toBeInstanceOf(RutinaFinalizada);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(MENSAJE_RUTINA_FINALIZADA);
    });

    it.each([
      ['borrador', () => crearRutina(), '2026-12-29'],
      ['futura', () => crearPublicada('2026-12-01'), '2026-11-30'],
      ['vigente', () => crearPublicada('2026-12-01'), '2026-12-28'],
    ])('US-06: acepta una rutina en situación %s', (_caso, crear, hoy) => {
      expect(() => crear().asegurarEditable(hoy)).not.toThrow();
    });
  });

  describe('nombre', () => {
    it.each([
      ['ausente', undefined],
      ['null', null],
      ['vacío', ''],
      ['solo espacios', '   '],
      ['no string', 123],
    ])(
      'US-05: rechaza un nombre %s con el mensaje del contrato',
      (_caso, nombre) => {
        const error = capturarError(() => crearRutina({ nombre }));

        expect(error).toBeInstanceOf(NombreRutinaInvalido);
        expect(error.tipo).toBe('VALIDACION');
        expect(error.message).toBe(MENSAJE_NOMBRE_RUTINA_REQUERIDO);
      },
    );

    it('US-05: acepta un nombre de exactamente 100 caracteres', () => {
      const rutina = crearRutina({ nombre: 'a'.repeat(100) });

      expect(rutina.nombre.valor).toHaveLength(100);
    });

    it('US-05: rechaza un nombre de 101 caracteres', () => {
      const error = capturarError(() =>
        crearRutina({ nombre: 'a'.repeat(101) }),
      );

      expect(error).toBeInstanceOf(NombreRutinaInvalido);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO);
    });

    it('US-05: mide el largo después del trim', () => {
      const rutina = crearRutina({ nombre: `  ${'a'.repeat(100)}  ` });

      expect(rutina.nombre.valor).toHaveLength(100);
    });
  });

  describe('descripción', () => {
    it.each([
      ['ausente', undefined],
      ['null', null],
      ['vacía', ''],
      ['solo espacios', '   '],
    ])(
      'US-05: acepta una descripción %s y la guarda como null',
      (_caso, descripcion) => {
        const rutina = crearRutina({ descripcion });

        expect(rutina.descripcion).toBeNull();
      },
    );

    it('US-05: acepta una descripción de exactamente 500 caracteres', () => {
      const rutina = crearRutina({ descripcion: 'a'.repeat(500) });

      expect(rutina.descripcion?.valor).toHaveLength(500);
    });

    it('US-05: rechaza una descripción de 501 caracteres', () => {
      const error = capturarError(() =>
        crearRutina({ descripcion: 'a'.repeat(501) }),
      );

      expect(error).toBeInstanceOf(DescripcionRutinaInvalida);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA);
    });

    it('US-05: rechaza una descripción que no es string con el mensaje genérico', () => {
      const error = capturarError(() => crearRutina({ descripcion: 123 }));

      expect(error).toBeInstanceOf(DescripcionRutinaInvalida);
      expect(error.tipo).toBe('VALIDACION');
      expect(error.message).toBe(ERROR_VALIDACION_POR_DEFECTO);
    });
  });

  describe('duración', () => {
    it.each([1, 4, 52])(
      'US-05: acepta la duración entera %i',
      (duracionSemanas) => {
        const rutina = crearRutina({ duracionSemanas });

        expect(rutina.duracionSemanas.valor).toBe(duracionSemanas);
      },
    );

    it.each([
      ['ausente', undefined],
      ['null', null],
      ['cero', 0],
      ['negativa', -1],
      ['decimal', 1.5],
      ['string', '4'],
      ['NaN', NaN],
    ])(
      'US-05: rechaza una duración %s con el mensaje del contrato',
      (_caso, duracionSemanas) => {
        const error = capturarError(() => crearRutina({ duracionSemanas }));

        expect(error).toBeInstanceOf(DuracionRutinaInvalida);
        expect(error.tipo).toBe('VALIDACION');
        expect(error.message).toBe(MENSAJE_DURACION_RUTINA_INVALIDA);
      },
    );

    it.each([53, 3_000_000_000])(
      'US-05: rechaza la duración %d por superar las 52 semanas',
      (duracionSemanas) => {
        const error = capturarError(() => crearRutina({ duracionSemanas }));

        expect(error).toBeInstanceOf(DuracionRutinaInvalida);
        expect(error.tipo).toBe('VALIDACION');
        expect(error.message).toBe(MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA);
      },
    );
  });
});
