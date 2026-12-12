import { HashService } from './hash.service';

describe('HashService', () => {
  const servicio = new HashService();
  const contrasena = 'Prueba1234';

  it('genera un hash distinto del texto plano', async () => {
    const hash = await servicio.hashear(contrasena);

    expect(hash).not.toBe(contrasena);
  });

  it('genera hashes distintos para la misma contraseña', async () => {
    const [primero, segundo] = await Promise.all([
      servicio.hashear(contrasena),
      servicio.hashear(contrasena),
    ]);

    expect(primero).not.toBe(segundo);
  });

  it('acepta la contraseña correcta', async () => {
    const hash = await servicio.hashear(contrasena);

    await expect(servicio.comparar(contrasena, hash)).resolves.toBe(true);
  });

  it('rechaza la contraseña incorrecta', async () => {
    const hash = await servicio.hashear(contrasena);

    await expect(servicio.comparar('Otra1234', hash)).resolves.toBe(false);
  });
});
