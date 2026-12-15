import type { PlanCopiado } from '../../domain/registro-ejercicio';

export type PlanificacionParaRegistro =
  | { estado: 'DIA_AJENO_A_RUTINA_VIGENTE' }
  | { estado: 'DIA_ELIMINADO' }
  | { estado: 'FECHA_FUERA_DE_PERIODO' }
  | {
      estado: 'DISPONIBLE';
      nombreDia: string;
      ejercicios: readonly {
        ejercicioRutinaId: number;
        ejercicio: { id: number; nombre: string };
        plan: PlanCopiado;
      }[];
    };

export abstract class PlanificacionRegistroPort {
  // Resuelve la vigencia a hoy y el plan para fecha, con los ejercicios activos
  // en el orden del día de entrenamiento.
  abstract consultarDia(
    alumnoId: number,
    diaId: number,
    fecha: string,
    hoy: string,
  ): Promise<PlanificacionParaRegistro>;
}
