export interface ProgresionResponseDto {
  ejercicio: {
    id: number;
    nombre: string | null;
  };
  puntos: {
    fecha: string;
    peso_maximo: number;
  }[];
}
