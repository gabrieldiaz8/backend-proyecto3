import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { DiaEntrenamiento } from './dia-entrenamiento';
import { EjercicioRutina } from './ejercicio-rutina';
import {
  MENSAJE_DESCANSO_INVALIDO,
  MENSAJE_DIA_NO_ENCONTRADO,
  MENSAJE_EJERCICIO_NO_ENCONTRADO,
  MENSAJE_EJERCICIO_REPETIDO,
  MENSAJE_INDICACIONES_DEMASIADO_LARGAS,
  MENSAJE_NOMBRE_DIA_DEMASIADO_LARGO,
  MENSAJE_NOMBRE_DIA_REQUERIDO,
  MENSAJE_ORDEN_INVALIDO,
} from './errors/estructura.errors';
import { MENSAJE_RUTINA_FINALIZADA } from './errors/rutina.errors';
import { Rutina } from './rutina';

const HOY = '2026-12-10';

const DIAS_INICIALES = [
  [1, 1],
  [2, 2],
  [3, 3],
];
const EJERCICIOS_INICIALES = [
  [11, 1],
  [12, 2],
  [13, 3],
];

// El ejercicio del banco es siempre id + 100.
const crearEjercicio = (id: number, orden: number, eliminado = false) =>
  EjercicioRutina.reconstituir({
    id,
    ejercicioBancoId: id + 100,
    orden,
    descansoSegundos: 90,
    indicaciones: 'Bajar lento',
    eliminado,
  });

const crearDia = (
  id: number,
  nombre: string,
  orden: number,
  ejercicios: EjercicioRutina[],
  eliminado = false,
) =>
  DiaEntrenamiento.reconstituir({ id, nombre, orden, eliminado, ejercicios });

// Los elementos van desordenados a propósito. El ejercicio 14 y el día 4, con
// su ejercicio 41, están eliminados.
const crearRutina = (fechaInicio: string | null = null): Rutina =>
  Rutina.reconstituir({
    id: 12,
    alumnoId: 3,
    nombre: 'Hipertrofia 1',
    descripcion: null,
    fechaInicio,
    fechaInicioFijada: false,
    duracionSemanas: 4,
    estadoPublicacion: fechaInicio === null ? 'BORRADOR' : 'PUBLICADA',
    dias: [
      crearDia(3, 'Día Espalda', 3, []),
      crearDia(1, 'Día Pierna', 1, [
        crearEjercicio(13, 3),
        crearEjercicio(11, 1),
        crearEjercicio(14, 2, true),
        crearEjercicio(12, 2),
      ]),
      crearDia(4, 'Día quitado', 1, [crearEjercicio(41, 1, true)], true),
      crearDia(2, 'Día Pecho', 2, [crearEjercicio(21, 1)]),
    ],
  });

const verDias = (rutina: Rutina) =>
  rutina.dias.map((dia) => [dia.id, dia.orden]);

const verEjercicios = (rutina: Rutina) =>
  rutina.dias
    .find((dia) => dia.id === 1)
    ?.ejercicios.map((ejercicio) => [ejercicio.id, ejercicio.orden]);

// Con id null busca el ejercicio recién agregado.
const buscarEjercicio = (rutina: Rutina, id: number | null) =>
  rutina.todosLosDias
    .flatMap((dia) => dia.todosLosEjercicios)
    .find((ejercicio) => ejercicio.id === id);

const esperarError = (
  operacion: () => void,
  tipo: DomainError['tipo'],
  mensaje: string,
): void => {
  let error: unknown;

  try {
    operacion();
  } catch (capturado) {
    error = capturado;
  }

  expect(error).toBeInstanceOf(DomainError);
  expect((error as DomainError).tipo).toBe(tipo);
  expect((error as DomainError).message).toBe(mensaje);
};

describe('Rutina: estructura', () => {
  it('US-06: muestra días y ejercicios en orden y sin los eliminados', () => {
    const rutina = crearRutina();

    expect(verDias(rutina)).toEqual(DIAS_INICIALES);
    expect(verEjercicios(rutina)).toEqual(EJERCICIOS_INICIALES);
    expect(rutina.todosLosDias).toHaveLength(4);
  });

  it('US-06: un borrador nuevo no tiene días', () => {
    const rutina = Rutina.crearBorrador({
      alumnoId: 3,
      nombre: 'Hipertrofia 1',
      duracionSemanas: 4,
    });

    expect(rutina.dias).toEqual([]);
  });

  describe('agregarDia', () => {
    it('US-06: agrega el día al final, sin id ni ejercicios', () => {
      const rutina = crearRutina();

      rutina.agregarDia('  Día Brazos  ', HOY);

      expect(verDias(rutina)).toEqual([...DIAS_INICIALES, [null, 4]]);
      expect(rutina.dias[3].nombre.valor).toBe('Día Brazos');
      expect(rutina.dias[3].ejercicios).toEqual([]);
    });

    it.each([undefined, null, '', '   ', 5])(
      'US-06: rechaza el nombre %p',
      (nombre) => {
        const rutina = crearRutina();

        esperarError(
          () => rutina.agregarDia(nombre, HOY),
          'VALIDACION',
          MENSAJE_NOMBRE_DIA_REQUERIDO,
        );
        expect(verDias(rutina)).toEqual(DIAS_INICIALES);
      },
    );

    it('US-06: acepta un nombre de 100 caracteres y rechaza uno de 101', () => {
      const rutina = crearRutina();

      rutina.agregarDia('a'.repeat(100), HOY);

      expect(rutina.dias).toHaveLength(4);
      esperarError(
        () => rutina.agregarDia('a'.repeat(101), HOY),
        'VALIDACION',
        MENSAJE_NOMBRE_DIA_DEMASIADO_LARGO,
      );
    });
  });

  describe('modificarDia', () => {
    it('US-06: cambia el nombre y conserva el orden y los ejercicios', () => {
      const rutina = crearRutina();

      rutina.modificarDia(1, { nombre: 'Día Glúteos' }, HOY);

      expect(rutina.dias[0].nombre.valor).toBe('Día Glúteos');
      expect(verDias(rutina)).toEqual(DIAS_INICIALES);
      expect(verEjercicios(rutina)).toEqual(EJERCICIOS_INICIALES);
    });

    it.each([
      ['hacia adelante', 1, 3, [2, 3, 1]],
      ['hacia atrás', 3, 1, [3, 1, 2]],
      ['al medio', 1, 2, [2, 1, 3]],
      ['a su mismo lugar', 2, 2, [1, 2, 3]],
    ])(
      'US-06: mueve un día %s y desplaza a los demás',
      (_caso, diaId, orden, esperado) => {
        const rutina = crearRutina();

        rutina.modificarDia(diaId, { orden }, HOY);

        expect(verDias(rutina)).toEqual(
          esperado.map((id, indice) => [id, indice + 1]),
        );
      },
    );

    it.each([0, -1, 4, 1.5, '2', null])(
      'US-06: rechaza el orden %p y no cambia nada',
      (orden) => {
        const rutina = crearRutina();

        esperarError(
          () => rutina.modificarDia(1, { nombre: 'Otro', orden }, HOY),
          'VALIDACION',
          MENSAJE_ORDEN_INVALIDO,
        );
        expect(rutina.dias[0].nombre.valor).toBe('Día Pierna');
        expect(verDias(rutina)).toEqual(DIAS_INICIALES);
      },
    );
  });

  describe('quitarDia', () => {
    it('US-06: marca el día y sus ejercicios como eliminados sin borrarlos', () => {
      const rutina = crearRutina();

      rutina.quitarDia(1, HOY);

      expect(verDias(rutina)).toEqual([
        [2, 1],
        [3, 2],
      ]);
      expect(rutina.todosLosDias).toHaveLength(4);

      const quitado = rutina.todosLosDias.find((dia) => dia.id === 1);
      expect(quitado?.eliminado).toBe(true);
      expect(
        quitado?.todosLosEjercicios.map(({ eliminado }) => eliminado),
      ).toEqual([true, true, true, true]);
    });
  });

  describe('agregarEjercicio', () => {
    it('US-06: lo agrega al final si no se indica el orden', () => {
      const rutina = crearRutina();

      rutina.agregarEjercicio(
        1,
        {
          ejercicioBancoId: 8,
          descansoSegundos: 60,
          indicaciones: '  Sin rebote  ',
        },
        HOY,
      );

      expect(verEjercicios(rutina)).toEqual([
        ...EJERCICIOS_INICIALES,
        [null, 4],
      ]);
      const agregado = buscarEjercicio(rutina, null);
      expect(agregado?.ejercicioBancoId).toBe(8);
      expect(agregado?.descansoSegundos?.valor).toBe(60);
      expect(agregado?.indicaciones?.valor).toBe('Sin rebote');
    });

    it('US-06: lo inserta en el orden indicado y desplaza a los demás', () => {
      const rutina = crearRutina();

      rutina.agregarEjercicio(1, { ejercicioBancoId: 8, orden: 2 }, HOY);

      expect(verEjercicios(rutina)).toEqual([
        [11, 1],
        [null, 2],
        [12, 3],
        [13, 4],
      ]);
    });

    it('US-06: guarda como null el descanso ausente y las indicaciones vacías', () => {
      const rutina = crearRutina();

      rutina.agregarEjercicio(
        1,
        { ejercicioBancoId: 8, indicaciones: '   ' },
        HOY,
      );

      const agregado = buscarEjercicio(rutina, null);
      expect(agregado?.descansoSegundos).toBeNull();
      expect(agregado?.indicaciones).toBeNull();
    });

    it('US-06: rechaza un ejercicio del banco repetido en el mismo día', () => {
      const rutina = crearRutina();

      esperarError(
        () => rutina.agregarEjercicio(1, { ejercicioBancoId: 111 }, HOY),
        'VALIDACION',
        MENSAJE_EJERCICIO_REPETIDO,
      );
      expect(verEjercicios(rutina)).toEqual(EJERCICIOS_INICIALES);
    });

    it.each([
      ['está en otro día', 2, 111],
      ['fue quitado de ese día', 1, 114],
    ])(
      'US-06: acepta un ejercicio del banco que %s',
      (_caso, diaId, ejercicioBancoId) => {
        const rutina = crearRutina();

        rutina.agregarEjercicio(diaId, { ejercicioBancoId }, HOY);

        expect(buscarEjercicio(rutina, null)?.ejercicioBancoId).toBe(
          ejercicioBancoId,
        );
      },
    );

    it('US-06: acepta los valores límite de descanso e indicaciones', () => {
      const rutina = crearRutina();

      rutina.agregarEjercicio(
        3,
        { ejercicioBancoId: 7, descansoSegundos: 1 },
        HOY,
      );
      rutina.agregarEjercicio(
        3,
        {
          ejercicioBancoId: 8,
          descansoSegundos: 3600,
          indicaciones: 'a'.repeat(500),
        },
        HOY,
      );

      expect(rutina.dias[2].ejercicios).toHaveLength(2);
    });

    it.each([
      ['descanso 0', { descansoSegundos: 0 }, MENSAJE_DESCANSO_INVALIDO],
      ['descanso 3601', { descansoSegundos: 3601 }, MENSAJE_DESCANSO_INVALIDO],
      [
        'descanso decimal',
        { descansoSegundos: 1.5 },
        MENSAJE_DESCANSO_INVALIDO,
      ],
      [
        'descanso string',
        { descansoSegundos: '60' },
        MENSAJE_DESCANSO_INVALIDO,
      ],
      [
        'indicaciones de 501 caracteres',
        { indicaciones: 'a'.repeat(501) },
        MENSAJE_INDICACIONES_DEMASIADO_LARGAS,
      ],
      [
        'indicaciones no string',
        { indicaciones: 5 },
        ERROR_VALIDACION_POR_DEFECTO,
      ],
      ['orden 0', { orden: 0 }, MENSAJE_ORDEN_INVALIDO],
      ['orden con un salto', { orden: 5 }, MENSAJE_ORDEN_INVALIDO],
    ])('US-06: rechaza %s y no agrega nada', (_caso, datos, mensaje) => {
      const rutina = crearRutina();

      esperarError(
        () =>
          rutina.agregarEjercicio(1, { ejercicioBancoId: 8, ...datos }, HOY),
        'VALIDACION',
        mensaje,
      );
      expect(verEjercicios(rutina)).toEqual(EJERCICIOS_INICIALES);
    });
  });

  describe('modificarEjercicio', () => {
    it('US-06: lo mueve dentro del día y conserva sus datos', () => {
      const rutina = crearRutina();

      rutina.modificarEjercicio(13, { orden: 1 }, HOY);

      expect(verEjercicios(rutina)).toEqual([
        [13, 1],
        [11, 2],
        [12, 3],
      ]);
      const ejercicio = buscarEjercicio(rutina, 13);
      expect(ejercicio?.descansoSegundos?.valor).toBe(90);
      expect(ejercicio?.indicaciones?.valor).toBe('Bajar lento');
    });

    it('US-06: un campo ausente no cambia y null lo borra', () => {
      const rutina = crearRutina();

      rutina.modificarEjercicio(11, { descansoSegundos: null }, HOY);
      rutina.modificarEjercicio(12, { indicaciones: null }, HOY);

      const [primero, segundo] = [11, 12].map((id) =>
        buscarEjercicio(rutina, id),
      );
      expect(primero?.descansoSegundos).toBeNull();
      expect(primero?.indicaciones?.valor).toBe('Bajar lento');
      expect(segundo?.descansoSegundos?.valor).toBe(90);
      expect(segundo?.indicaciones).toBeNull();
      expect(verEjercicios(rutina)).toEqual(EJERCICIOS_INICIALES);
    });

    it('US-06: rechaza un orden mayor al último y no cambia nada', () => {
      const rutina = crearRutina();

      esperarError(
        () =>
          rutina.modificarEjercicio(
            11,
            { descansoSegundos: 30, orden: 4 },
            HOY,
          ),
        'VALIDACION',
        MENSAJE_ORDEN_INVALIDO,
      );
      expect(buscarEjercicio(rutina, 11)?.descansoSegundos?.valor).toBe(90);
    });
  });

  it('US-06: quitarEjercicio lo marca como eliminado y reordena los demás', () => {
    const rutina = crearRutina();

    rutina.quitarEjercicio(11, HOY);

    expect(verEjercicios(rutina)).toEqual([
      [12, 1],
      [13, 2],
    ]);
    expect(buscarEjercicio(rutina, 11)?.eliminado).toBe(true);
    expect(buscarEjercicio(rutina, 14)?.eliminado).toBe(true);
  });

  it.each([
    ['inexistente', 99],
    ['eliminado', 4],
  ])('US-06: no encuentra un día %s', (_caso, diaId) => {
    const rutina = crearRutina();

    [
      () => rutina.modificarDia(diaId, { nombre: 'Otro' }, HOY),
      () => rutina.quitarDia(diaId, HOY),
      () => rutina.agregarEjercicio(diaId, { ejercicioBancoId: 8 }, HOY),
    ].forEach((operacion) =>
      esperarError(operacion, 'NO_ENCONTRADO', MENSAJE_DIA_NO_ENCONTRADO),
    );
  });

  it.each([
    ['inexistente', 99],
    ['eliminado', 14],
    ['de un día eliminado', 41],
  ])('US-06: no encuentra un ejercicio %s', (_caso, ejercicioId) => {
    const rutina = crearRutina();

    [
      () => rutina.modificarEjercicio(ejercicioId, { orden: 1 }, HOY),
      () => rutina.quitarEjercicio(ejercicioId, HOY),
    ].forEach((operacion) =>
      esperarError(operacion, 'NO_ENCONTRADO', MENSAJE_EJERCICIO_NO_ENCONTRADO),
    );
  });

  describe.each<[string, (rutina: Rutina, hoy: string) => void]>([
    ['agregarDia', (rutina, hoy) => rutina.agregarDia('Otro', hoy)],
    [
      'modificarDia',
      (rutina, hoy) => rutina.modificarDia(1, { nombre: 'Otro' }, hoy),
    ],
    ['quitarDia', (rutina, hoy) => rutina.quitarDia(1, hoy)],
    [
      'agregarEjercicio',
      (rutina, hoy) => rutina.agregarEjercicio(1, { ejercicioBancoId: 8 }, hoy),
    ],
    [
      'modificarEjercicio',
      (rutina, hoy) => rutina.modificarEjercicio(11, { orden: 2 }, hoy),
    ],
    ['quitarEjercicio', (rutina, hoy) => rutina.quitarEjercicio(11, hoy)],
  ])('%s según la situación', (_operacion, operar) => {
    it('US-06: se rechaza en una rutina finalizada y no cambia nada', () => {
      const rutina = crearRutina('2026-12-01');
      const antes = rutina.todosLosDias;

      esperarError(
        () => operar(rutina, '2026-12-29'),
        'VALIDACION',
        MENSAJE_RUTINA_FINALIZADA,
      );
      expect(rutina.todosLosDias).toBe(antes);
    });

    it.each([
      ['borrador', null, HOY],
      ['futura', '2026-12-01', '2026-11-30'],
      ['vigente', '2026-12-01', '2026-12-28'],
    ])('US-06: se acepta en una rutina %s', (_caso, fechaInicio, hoy) => {
      const rutina = crearRutina(fechaInicio);
      const antes = rutina.todosLosDias;

      operar(rutina, hoy);

      expect(rutina.todosLosDias).not.toEqual(antes);
    });
  });
});
