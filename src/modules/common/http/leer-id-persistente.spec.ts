import { leerIdPersistente } from './leer-id-persistente';

describe('leerIdPersistente', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['001', 1],
    ['2147483647', 2_147_483_647],
  ])('lee %p como %d', (valor, id) => {
    expect(leerIdPersistente(valor)).toBe(id);
  });

  it.each(
    [
      '2147483648',
      '9007199254740992',
      '0',
      '000',
      '-1',
      '+1',
      '1.5',
      '1e3',
      '0x10',
      'abc',
      '',
      ' 1',
      '1 ',
      '1\n',
      '１',
      null,
      undefined,
      1,
      ['1'],
    ].map((valor) => ({ valor })),
  )('rechaza $valor', ({ valor }) => {
    expect(leerIdPersistente(valor)).toBeNull();
  });

  it.each(['01', '001', '00042'])('rechaza %p sin ceros iniciales', (valor) => {
    expect(leerIdPersistente(valor, false)).toBeNull();
  });

  it.each(['1', '42', '2147483647'])('lee %p sin ceros iniciales', (valor) => {
    expect(leerIdPersistente(valor, false)).toBe(Number(valor));
  });
});
