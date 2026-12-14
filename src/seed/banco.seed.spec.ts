import { EntityManager } from 'typeorm';
import {
  EJERCICIOS_BANCO,
  EjercicioBancoSeed,
  GRUPOS_MUSCULARES,
  sembrarBanco,
} from './banco.seed';

const crearManager = (nombresExistentes: string[]) => {
  const repositorio = {
    find: jest
      .fn()
      .mockResolvedValue(nombresExistentes.map((nombre) => ({ nombre }))),
    insert: jest
      .fn<Promise<void>, [EjercicioBancoSeed[]]>()
      .mockResolvedValue(undefined),
  };
  const manager = {
    getRepository: jest.fn().mockReturnValue(repositorio),
  } as unknown as EntityManager;

  return { manager, repositorio };
};

describe('Semilla del banco de ejercicios', () => {
  describe('datos', () => {
    it('carga un banco amplio de ejercicios', () => {
      expect(EJERCICIOS_BANCO.length).toBeGreaterThanOrEqual(100);
    });

    it('no repite nombres de ejercicio', () => {
      const nombres = EJERCICIOS_BANCO.map(({ nombre }) => nombre);

      expect(new Set(nombres).size).toBe(nombres.length);
    });

    it('no repite nombres aunque cambien mayúsculas o espacios', () => {
      const nombres = EJERCICIOS_BANCO.map(({ nombre }) =>
        nombre.trim().toLowerCase(),
      );

      expect(new Set(nombres).size).toBe(nombres.length);
    });

    it('respeta los largos de la tabla ejercicio_banco', () => {
      for (const { nombre, grupoMuscular } of EJERCICIOS_BANCO) {
        expect(nombre.trim()).toBe(nombre);
        expect(nombre.length).toBeGreaterThan(0);
        expect(nombre.length).toBeLessThanOrEqual(100);
        expect(grupoMuscular.length).toBeLessThanOrEqual(50);
      }
    });

    it('tiene ejercicios en todos los grupos musculares', () => {
      const gruposConEjercicios = new Set(
        EJERCICIOS_BANCO.map(({ grupoMuscular }) => grupoMuscular),
      );

      expect([...gruposConEjercicios].sort()).toEqual(
        [...GRUPOS_MUSCULARES].sort(),
      );
    });

    it('incluye la Sentadilla en Piernas, como en el contrato de la API', () => {
      expect(EJERCICIOS_BANCO).toContainEqual({
        nombre: 'Sentadilla',
        grupoMuscular: 'Piernas',
      });
    });
  });

  describe('sembrarBanco', () => {
    it('con el banco vacío inserta todos los ejercicios', async () => {
      const { manager, repositorio } = crearManager([]);

      const insertados = await sembrarBanco(manager);

      expect(insertados).toBe(EJERCICIOS_BANCO.length);
      expect(repositorio.insert).toHaveBeenCalledWith(EJERCICIOS_BANCO);
    });

    it('solo inserta los ejercicios que faltan, sin tocar los existentes', async () => {
      const { manager, repositorio } = crearManager([
        'Sentadilla',
        'Press de banca plano',
      ]);

      const insertados = await sembrarBanco(manager);

      expect(insertados).toBe(EJERCICIOS_BANCO.length - 2);
      const [enviados] = repositorio.insert.mock.calls[0];
      const nombresEnviados = enviados.map(({ nombre }) => nombre);
      expect(nombresEnviados).not.toContain('Sentadilla');
      expect(nombresEnviados).not.toContain('Press de banca plano');
    });

    it('al volver a ejecutarse no inserta nada', async () => {
      const { manager, repositorio } = crearManager(
        EJERCICIOS_BANCO.map(({ nombre }) => nombre),
      );

      const insertados = await sembrarBanco(manager);

      expect(insertados).toBe(0);
      expect(repositorio.insert).not.toHaveBeenCalled();
    });
  });
});
