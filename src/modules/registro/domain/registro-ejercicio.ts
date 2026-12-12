import { NumeroSerieDuplicado } from './errors/registro.errors';
import { SerieRealizada } from './serie-realizada';

export interface PlanCopiado {
  readonly semana: number;
  readonly rir: number | null;
  readonly series: readonly {
    readonly numero: number;
    readonly repeticiones: number;
  }[];
}

export interface DatosRegistroEjercicio {
  ejercicioRutinaId: number;
  ejercicioBancoId: number;
  plan: PlanCopiado | null;
  series: readonly SerieRealizada[];
  observacion?: string | null;
}

export class RegistroEjercicio {
  private constructor(
    public readonly ejercicioRutinaId: number,
    public readonly ejercicioBancoId: number,
    public readonly plan: PlanCopiado | null,
    private observacionRegistrada: string | null,
    private seriesRealizadas: readonly SerieRealizada[],
  ) {}

  static crear(datos: DatosRegistroEjercicio): RegistroEjercicio {
    const plan =
      datos.plan === null
        ? null
        : Object.freeze({
            semana: datos.plan.semana,
            rir: datos.plan.rir,
            series: Object.freeze(
              datos.plan.series.map(({ numero, repeticiones }) =>
                Object.freeze({ numero, repeticiones }),
              ),
            ),
          });

    return new RegistroEjercicio(
      datos.ejercicioRutinaId,
      datos.ejercicioBancoId,
      plan,
      datos.observacion ?? null,
      RegistroEjercicio.prepararSeries(datos.series),
    );
  }

  get series(): readonly SerieRealizada[] {
    return this.seriesRealizadas;
  }

  get observacion(): string | null {
    return this.observacionRegistrada;
  }

  corregirObservacion(observacion: string | null | undefined): void {
    if (observacion !== undefined && observacion !== '') {
      this.observacionRegistrada = observacion;
    }
  }

  reemplazarSeries(series: readonly SerieRealizada[]): void {
    this.seriesRealizadas = RegistroEjercicio.prepararSeries(series);
  }

  private static prepararSeries(
    series: readonly SerieRealizada[],
  ): readonly SerieRealizada[] {
    const numeros = new Set<number>();
    for (const { numero } of series) {
      if (numeros.has(numero)) {
        throw new NumeroSerieDuplicado();
      }
      numeros.add(numero);
    }

    return Object.freeze(
      series
        .filter((serie) => serie.tieneDatos)
        .sort((a, b) => a.numero - b.numero),
    );
  }
}
