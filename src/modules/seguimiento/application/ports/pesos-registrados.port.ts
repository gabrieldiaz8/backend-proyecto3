import type { PesoRegistrado } from '../../domain/progresion';

export const PESOS_REGISTRADOS_PORT = Symbol('PESOS_REGISTRADOS_PORT');

export interface PesosRegistradosPort {
  /**
   * Devuelve ids distintos de ejercicios del Banco con algún peso no nulo
   * en el historial del alumno, incluidos el peso 0 y las rutinas anteriores.
   * Devuelve [] si no hay resultados y no garantiza su orden.
   * El adaptador consumirá RegistroLecturaService.listarEjercicioIdsConPeso.
   */
  listarEjercicioIdsConPeso(alumnoId: number): Promise<number[]>;

  /**
   * Devuelve los pesos históricos individuales para el alumno y el id del
   * ejercicio en Banco, sin calcular máximos diarios. Conserva el peso 0 y
   * los decimales. Devuelve [] si no hay pesos registrados.
   * El adaptador consumirá RegistroLecturaService.listarPesosPorEjercicio,
   * que entrega pesos numéricos no nulos en orden ascendente por fecha
   * calendario (YYYY-MM-DD). PesoRegistrado admite null de forma defensiva.
   */
  obtenerPesos(
    alumnoId: number,
    ejercicioBancoId: number,
  ): Promise<PesoRegistrado[]>;
}
