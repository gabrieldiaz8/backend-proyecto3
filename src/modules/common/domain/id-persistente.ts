export const MAX_ID_POSTGRES = 2_147_483_647;

export function esIdPersistente(valor: unknown): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= 1 &&
    valor <= MAX_ID_POSTGRES
  );
}
