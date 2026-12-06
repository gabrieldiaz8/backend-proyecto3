import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import {
  DescripcionRutinaInvalida,
  DuracionRutinaInvalida,
  MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_INVALIDA,
  MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
  MENSAJE_NOMBRE_RUTINA_REQUERIDO,
  NombreRutinaInvalido,
} from './errors/rutina.errors';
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

const capturarError = (fn: () => unknown): DomainError => {
  try {
    fn();
  } catch (error) {
    return error as DomainError;
  }

  throw new Error('Se esperaba un error.');
};

describe('Rutina', () => {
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
