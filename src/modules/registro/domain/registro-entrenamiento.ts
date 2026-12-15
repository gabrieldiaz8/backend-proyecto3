import { FechaRegistro } from './fecha-registro';
import { PlanCopiado, RegistroEjercicio } from './registro-ejercicio';
import { DatosSerieRealizada, SerieRealizada } from './serie-realizada';

interface DatosRegistroEntrenamiento {
  alumnoId: number;
  diaId: number;
  observacionGeneral?: string | null;
}

export interface DatosCrearRegistroEntrenamiento extends DatosRegistroEntrenamiento {
  fecha: string;
  ejercicios: readonly {
    ejercicioRutinaId: number;
    ejercicioBancoId: number;
    plan: PlanCopiado;
  }[];
}

type EjercicioRegistrado = Readonly<
  Pick<
    RegistroEjercicio,
    'ejercicioRutinaId' | 'ejercicioBancoId' | 'plan' | 'observacion' | 'series'
  >
>;

export interface DatosReconstituirRegistroEntrenamiento extends DatosRegistroEntrenamiento {
  id: number;
  fecha: string;
  ejercicios: readonly EjercicioRegistrado[];
}

interface ObservacionesCarga {
  observacionGeneral?: string | null;
  observacionesPorEjercicio?: ReadonlyMap<number, string | null>;
}

export class RegistroEntrenamiento {
  private constructor(
    public readonly id: number | null,
    public readonly alumnoId: number,
    public readonly diaId: number,
    public readonly fecha: FechaRegistro,
    private observacionGeneralRegistrada: string | null,
    private readonly ejerciciosRegistrados: Map<number, RegistroEjercicio>,
  ) {}

  static crear(
    datos: DatosCrearRegistroEntrenamiento,
    hoy: string,
  ): RegistroEntrenamiento {
    const fecha = FechaRegistro.crear(datos.fecha, hoy);
    return new RegistroEntrenamiento(
      null,
      datos.alumnoId,
      datos.diaId,
      fecha,
      datos.observacionGeneral || null,
      new Map(
        datos.ejercicios.map(
          ({ ejercicioRutinaId, ejercicioBancoId, plan }) => [
            ejercicioRutinaId,
            RegistroEjercicio.crear({
              ejercicioRutinaId,
              ejercicioBancoId,
              plan,
              series: [],
            }),
          ],
        ),
      ),
    );
  }

  static reconstituir(
    datos: DatosReconstituirRegistroEntrenamiento,
  ): RegistroEntrenamiento {
    return new RegistroEntrenamiento(
      datos.id,
      datos.alumnoId,
      datos.diaId,
      FechaRegistro.crear(datos.fecha, datos.fecha),
      datos.observacionGeneral ?? null,
      new Map(
        datos.ejercicios.map((ejercicio) => [
          ejercicio.ejercicioRutinaId,
          RegistroEjercicio.crear(ejercicio),
        ]),
      ),
    );
  }

  get ejercicios(): readonly EjercicioRegistrado[] {
    return Array.from(this.ejerciciosRegistrados.values(), (ejercicio) => ({
      ejercicioRutinaId: ejercicio.ejercicioRutinaId,
      ejercicioBancoId: ejercicio.ejercicioBancoId,
      plan: ejercicio.plan,
      observacion: ejercicio.observacion,
      series: ejercicio.series,
    }));
  }

  get observacionGeneral(): string | null {
    return this.observacionGeneralRegistrada;
  }

  // Los mapas se indexan por ejercicioRutinaId. El de activos contiene ejercicioBancoId.
  // Una observación ausente o vacía no aporta un cambio; null indica borrado.
  aplicarCarga(
    ejerciciosEnviados: ReadonlyMap<number, readonly DatosSerieRealizada[]>,
    ejerciciosActivos: ReadonlyMap<number, number>,
    { observacionGeneral, observacionesPorEjercicio }: ObservacionesCarga = {},
  ): readonly number[] {
    const omitidos: number[] = [];
    const preparados: RegistroEjercicio[] = [];

    for (const [ejercicioRutinaId, series] of ejerciciosEnviados) {
      const ejercicioBancoId = ejerciciosActivos.get(ejercicioRutinaId);
      if (ejercicioBancoId === undefined) {
        omitidos.push(ejercicioRutinaId);
        continue;
      }

      preparados.push(
        RegistroEjercicio.crear({
          ejercicioRutinaId,
          ejercicioBancoId,
          plan: null,
          series: series.map((serie) => SerieRealizada.crear(serie)),
        }),
      );
    }

    for (const preparado of preparados) {
      const existente = this.ejerciciosRegistrados.get(
        preparado.ejercicioRutinaId,
      );
      if (existente) {
        existente.reemplazarSeries(preparado.series);
      } else {
        this.ejerciciosRegistrados.set(preparado.ejercicioRutinaId, preparado);
      }
      (existente ?? preparado).corregirObservacion(
        observacionesPorEjercicio?.get(preparado.ejercicioRutinaId),
      );
    }

    if (observacionGeneral !== undefined && observacionGeneral !== '') {
      this.observacionGeneralRegistrada = observacionGeneral;
    }

    return omitidos;
  }
}
