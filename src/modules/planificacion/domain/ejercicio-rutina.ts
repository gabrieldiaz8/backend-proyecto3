import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import {
  DescansoInvalido,
  IndicacionesInvalidas,
} from './errors/estructura.errors';
import type { Semana } from './semana-rutina';
import { DatosSeriePlanificada, SeriePlanificada } from './serie-planificada';

const MAX_DESCANSO_SEGUNDOS = 3600;
const LARGO_MAXIMO_INDICACIONES = 500;

export class DescansoSegundos {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): DescansoSegundos | null {
    if (valor === undefined || valor === null) {
      return null;
    }

    if (
      typeof valor !== 'number' ||
      !Number.isInteger(valor) ||
      valor < 1 ||
      valor > MAX_DESCANSO_SEGUNDOS
    ) {
      throw new DescansoInvalido();
    }

    return new DescansoSegundos(valor);
  }
}

export class Indicaciones {
  private constructor(public readonly valor: string) {}

  static crear(valor: unknown): Indicaciones | null {
    if (valor === undefined || valor === null) {
      return null;
    }

    if (typeof valor !== 'string') {
      throw new IndicacionesInvalidas(ERROR_VALIDACION_POR_DEFECTO);
    }

    const indicaciones = valor.trim();

    if (indicaciones.length === 0) {
      return null;
    }

    if (indicaciones.length > LARGO_MAXIMO_INDICACIONES) {
      throw new IndicacionesInvalidas();
    }

    return new Indicaciones(indicaciones);
  }
}

// Un campo undefined no cambia; null borra el descanso o las indicaciones.
export interface CambiosEjercicio {
  orden?: unknown;
  descansoSegundos?: unknown;
  indicaciones?: unknown;
}

export interface DatosAgregarEjercicio {
  ejercicioBancoId: number;
  orden?: unknown;
  descansoSegundos?: unknown;
  indicaciones?: unknown;
}

export interface DatosReconstituirEjercicio {
  id: number;
  ejercicioBancoId: number;
  orden: number;
  descansoSegundos: number | null;
  indicaciones: string | null;
  eliminado: boolean;
  // De todas las semanas. Sin series, el ejercicio no tiene configuración.
  series?: readonly DatosSeriePlanificada[];
}

// Inmutable: los cambios se piden a Rutina, que reemplaza el ejercicio.
export class EjercicioRutina {
  private constructor(
    public readonly id: number | null,
    public readonly ejercicioBancoId: number,
    public readonly orden: number,
    public readonly descansoSegundos: DescansoSegundos | null,
    public readonly indicaciones: Indicaciones | null,
    public readonly eliminado: boolean,
    // De todas las semanas: es lo que se persiste.
    public readonly series: readonly SeriePlanificada[],
  ) {}

  static crear(datos: DatosAgregarEjercicio, orden: number): EjercicioRutina {
    return new EjercicioRutina(
      null,
      datos.ejercicioBancoId,
      orden,
      DescansoSegundos.crear(datos.descansoSegundos),
      Indicaciones.crear(datos.indicaciones),
      false,
      [],
    );
  }

  static reconstituir(datos: DatosReconstituirEjercicio): EjercicioRutina {
    return new EjercicioRutina(
      datos.id,
      datos.ejercicioBancoId,
      datos.orden,
      DescansoSegundos.crear(datos.descansoSegundos),
      Indicaciones.crear(datos.indicaciones),
      datos.eliminado,
      (datos.series ?? []).map((serie) => SeriePlanificada.reconstituir(serie)),
    );
  }

  // Series de una semana, ordenadas por número. Sin configuración, lista vacía.
  seriesDeSemana(semana: number): { numero: number; repeticiones: number }[] {
    return this.series
      .filter((serie) => serie.semana === semana)
      .sort((a, b) => a.numero - b.numero)
      .map(({ numero, repeticiones }) => ({
        numero,
        repeticiones: repeticiones.valor,
      }));
  }

  // Reemplaza las series de la semana; el número sale de la posición (1, 2...).
  // Una serie con el mismo número conserva su id: se actualiza, no se recrea.
  conSeriesDeSemana(
    semana: Semana,
    repeticiones: readonly unknown[],
  ): EjercicioRutina {
    const actuales = this.series.filter(
      (serie) => serie.semana === semana.valor,
    );
    const nuevas = repeticiones.map((valor, indice) => {
      const numero = indice + 1;
      const actual = actuales.find((serie) => serie.numero === numero);

      return SeriePlanificada.crear(
        semana.valor,
        numero,
        valor,
        actual?.id ?? null,
      );
    });

    return this.conSeries([
      ...this.series.filter((serie) => serie.semana !== semana.valor),
      ...nuevas,
    ]);
  }

  // RN-33: descarta las series de las semanas posteriores a la indicada.
  sinSemanasPosteriores(semana: number): EjercicioRutina {
    return this.conSeries(
      this.series.filter((serie) => serie.semana <= semana),
    );
  }

  conDatos(cambios: CambiosEjercicio): EjercicioRutina {
    return new EjercicioRutina(
      this.id,
      this.ejercicioBancoId,
      this.orden,
      cambios.descansoSegundos === undefined
        ? this.descansoSegundos
        : DescansoSegundos.crear(cambios.descansoSegundos),
      cambios.indicaciones === undefined
        ? this.indicaciones
        : Indicaciones.crear(cambios.indicaciones),
      this.eliminado,
      this.series,
    );
  }

  conOrden(orden: number): EjercicioRutina {
    return new EjercicioRutina(
      this.id,
      this.ejercicioBancoId,
      orden,
      this.descansoSegundos,
      this.indicaciones,
      this.eliminado,
      this.series,
    );
  }

  comoEliminado(): EjercicioRutina {
    return new EjercicioRutina(
      this.id,
      this.ejercicioBancoId,
      this.orden,
      this.descansoSegundos,
      this.indicaciones,
      true,
      this.series,
    );
  }

  private conSeries(series: readonly SeriePlanificada[]): EjercicioRutina {
    return new EjercicioRutina(
      this.id,
      this.ejercicioBancoId,
      this.orden,
      this.descansoSegundos,
      this.indicaciones,
      this.eliminado,
      series,
    );
  }
}
