// Consulta al banco sin depender de sus entidades (RN-10).
export abstract class EjercicioBancoPort {
  abstract existe(ejercicioBancoId: number): Promise<boolean>;
}
