import { esIdPersistente } from '../domain/id-persistente';

export function leerIdPersistente(
  valor: unknown,
  permitirCerosIniciales = true,
): number | null {
  if (
    typeof valor !== 'string' ||
    valor.length === 0 ||
    /[^0-9]/.test(valor) ||
    (!permitirCerosIniciales && valor.startsWith('0'))
  ) {
    return null;
  }

  const id = Number(valor);
  return esIdPersistente(id) ? id : null;
}
