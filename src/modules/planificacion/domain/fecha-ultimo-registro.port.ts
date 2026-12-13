export abstract class FechaUltimoRegistroPort {
  abstract fechaUltimoRegistro(rutinaId: number): Promise<string | null>;
}
