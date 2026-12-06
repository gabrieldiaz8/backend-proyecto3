import { Rutina } from './rutina';

export type RutinaGuardada = Rutina & { readonly id: number };

export abstract class RutinaRepository {
  abstract guardar(rutina: Rutina): Promise<RutinaGuardada>;
}
