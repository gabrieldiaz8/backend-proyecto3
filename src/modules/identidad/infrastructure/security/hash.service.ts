import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

// Deuda técnica: bcrypt ignora los bytes posteriores al 72; RN-31 no define máximo.
const COSTO_BCRYPT = 10;

@Injectable()
export class HashService {
  hashear(contrasena: string): Promise<string> {
    return bcrypt.hash(contrasena, COSTO_BCRYPT);
  }

  comparar(contrasena: string, hash: string): Promise<boolean> {
    return bcrypt.compare(contrasena, hash);
  }
}
