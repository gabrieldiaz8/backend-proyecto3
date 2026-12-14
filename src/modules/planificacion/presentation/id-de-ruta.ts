import { leerIdPersistente } from '../../common/http/leer-id-persistente';

const ID_INEXISTENTE = 0;

// Un id de la ruta que no es un entero positivo no puede existir: se convierte
// en uno inexistente para que responda 404, como pide US-06, y no 400.
export const idDeRuta = (valor: string): number =>
  leerIdPersistente(valor, false) ?? ID_INEXISTENTE;
