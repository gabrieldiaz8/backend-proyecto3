import { esIdPersistente, MAX_ID_POSTGRES } from './id-persistente';

describe('ID persistente', () => {
  it('usa el máximo del integer de PostgreSQL', () => {
    expect(MAX_ID_POSTGRES).toBe(2_147_483_647);
  });

  it.each([1, 42, 2_147_483_646, 2_147_483_647])('acepta %p', (valor) =>
    expect(esIdPersistente(valor)).toBe(true),
  );

  it.each(
    [
      2_147_483_648,
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER + 1,
      0,
      -0,
      -1,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      '1',
      '',
      null,
      undefined,
      true,
      {},
      [],
    ].map((valor) => ({ valor })),
  )('rechaza $valor', ({ valor }) => {
    expect(esIdPersistente(valor)).toBe(false);
  });
});
