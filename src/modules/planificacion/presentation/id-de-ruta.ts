// Máximo del tipo integer de PostgreSQL, que es el de los ids.
const MAX_ID = 2_147_483_647;
const ID_INEXISTENTE = 0;

// Un id de la ruta que no es un entero positivo no puede existir: se convierte
// en uno inexistente para que responda 404, como pide US-06, y no 400.
export const idDeRuta = (valor: string): number => {
  if (!/^[1-9]\d*$/.test(valor)) {
    return ID_INEXISTENTE;
  }

  const id = Number(valor);
  return id > MAX_ID ? ID_INEXISTENTE : id;
};
