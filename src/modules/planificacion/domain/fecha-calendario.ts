const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

// Las fechas son YYYY-MM-DD. Se opera en UTC para no depender de la zona horaria.
const aMilisegundos = (fecha: string): number =>
  Date.parse(`${fecha}T00:00:00Z`);

export const sumarDias = (fecha: string, dias: number): string =>
  new Date(aMilisegundos(fecha) + dias * MILISEGUNDOS_POR_DIA)
    .toISOString()
    .slice(0, 10);

export const diasEntre = (desde: string, hasta: string): number =>
  (aMilisegundos(hasta) - aMilisegundos(desde)) / MILISEGUNDOS_POR_DIA;
