export interface EjercicioBancoResumen {
  id: number;
  nombre: string;
  grupoMuscular: string;
}

// Consulta al banco sin depender de sus entidades (RN-10).
export abstract class EjercicioBancoPort {
  abstract existe(ejercicioBancoId: number): Promise<boolean>;

  // Todos los ids en una sola consulta. Omite los que no existen.
  abstract buscarResumenes(ids: number[]): Promise<EjercicioBancoResumen[]>;
}
