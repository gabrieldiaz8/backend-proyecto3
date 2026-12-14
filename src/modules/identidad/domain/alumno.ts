export class Alumno {
  constructor(
    public readonly id: number,
    public readonly nombre: string,
    public readonly apellido: string,
    public readonly dni: string,
    public readonly entrenadorId: number,
  ) {}
}

export interface AlumnoConCuenta {
  alumno: Alumno;
  tieneCuenta: boolean;
}

export interface AlumnoResumen {
  id: number;
  nombre: string;
  apellido: string;
}
