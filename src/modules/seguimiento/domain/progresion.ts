export interface PesoRegistrado {
  /** Fecha calendario válida en formato YYYY-MM-DD. */
  fecha: string;
  peso: number | null;
}

export interface PuntoProgresion {
  fecha: string;
  pesoMaximo: number;
}

/** Calcula la progresión de un único alumno y ejercicio. */
export function calcularPesoMaximoPorFecha(
  pesos: readonly PesoRegistrado[],
): PuntoProgresion[] {
  const maximosPorFecha = new Map<string, number>();

  for (const { fecha, peso } of pesos) {
    if (peso === null || !Number.isFinite(peso)) {
      continue;
    }

    const maximoAnterior = maximosPorFecha.get(fecha) ?? -Infinity;
    maximosPorFecha.set(fecha, Math.max(maximoAnterior, peso));
  }

  return [...maximosPorFecha]
    .sort(([fechaA], [fechaB]) => fechaA.localeCompare(fechaB))
    .map(([fecha, pesoMaximo]) => ({ fecha, pesoMaximo }));
}
