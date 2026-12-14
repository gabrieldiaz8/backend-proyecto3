import type { PuntoProgresion } from '../../domain/progresion';

export interface ProgresionConsultaDto {
  ejercicio: {
    id: number;
    nombre: string | null;
  };
  puntos: PuntoProgresion[];
}
