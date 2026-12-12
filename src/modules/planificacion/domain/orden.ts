import { OrdenInvalido } from './errors/estructura.errors';

interface Ordenable<T> {
  readonly orden: number;
  readonly eliminado: boolean;
  conOrden(orden: number): T;
}

// Deja los órdenes consecutivos desde 1, según la posición en la lista.
export const renumerar = <T extends Ordenable<T>>(
  elementos: readonly T[],
): T[] => elementos.map((elemento, indice) => elemento.conOrden(indice + 1));

// Inserta en la posición pedida y desplaza a los demás. Para mover un
// elemento, la lista no debe incluirlo.
export const insertarEnOrden = <T extends Ordenable<T>>(
  elementos: readonly T[],
  elemento: T,
  orden: unknown,
): T[] => {
  if (
    typeof orden !== 'number' ||
    !Number.isInteger(orden) ||
    orden < 1 ||
    orden > elementos.length + 1
  ) {
    throw new OrdenInvalido();
  }

  return renumerar([
    ...elementos.slice(0, orden - 1),
    elemento,
    ...elementos.slice(orden - 1),
  ]);
};

export const activosEnOrden = <T extends Ordenable<T>>(
  elementos: readonly T[],
): T[] =>
  elementos
    .filter((elemento) => !elemento.eliminado)
    .sort((a, b) => a.orden - b.orden);

export const soloEliminados = <T extends Ordenable<T>>(
  elementos: readonly T[],
): T[] => elementos.filter((elemento) => elemento.eliminado);
