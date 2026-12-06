import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import {
  DescansoInvalido,
  IndicacionesInvalidas,
} from './errors/estructura.errors';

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
  ) {}

  static crear(datos: DatosAgregarEjercicio, orden: number): EjercicioRutina {
    return new EjercicioRutina(
      null,
      datos.ejercicioBancoId,
      orden,
      DescansoSegundos.crear(datos.descansoSegundos),
      Indicaciones.crear(datos.indicaciones),
      false,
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
    );
  }
}
