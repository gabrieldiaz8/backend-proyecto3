import { Allow } from 'class-validator';

// { rir }: entero o null (lo borra). Lo valida el dominio (RN-32).
export class ConfigurarRirDto {
  @Allow()
  rir: unknown;
}
