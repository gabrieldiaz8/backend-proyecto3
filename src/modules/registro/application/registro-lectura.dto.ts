export interface RegistroResumenDto {
  id: number;
  fecha: string;
  diaId: number;
}

export interface RegistroDetalleDto extends RegistroResumenDto {
  alumnoId: number;
  observacionGeneral: string | null;
  ejercicios: {
    ejercicioRutinaId: number;
    ejercicioBancoId: number;
    observacion: string | null;
    plan: {
      semana: number;
      rir: number | null;
      series: { numero: number; repeticiones: number }[];
    } | null;
    series: {
      numero: number;
      peso: number | null;
      repeticiones: number | null;
    }[];
  }[];
}

export interface PesoRegistradoDto {
  fecha: string;
  peso: number;
}
