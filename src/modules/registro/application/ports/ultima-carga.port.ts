import type { UltimaCargaDto } from '../dto/abrir-registro.dto';

export abstract class UltimaCargaPort {
  // Por ejercicio del banco, devuelve el antecedente más reciente anterior a
  // fecha, con solo las series que tienen peso o repeticiones. Sin antecedente, null.
  abstract buscarAnterior(
    alumnoId: number,
    ejercicioBancoId: number,
    fecha: string,
  ): Promise<UltimaCargaDto | null>;
}
