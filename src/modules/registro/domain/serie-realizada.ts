import { NumeroSerieInvalido } from './errors/registro.errors';
import { Peso } from './peso';
import { Repeticiones } from './repeticiones';

export interface DatosSerieRealizada {
  numero: number;
  peso?: unknown;
  repeticiones?: unknown;
}

export class SerieRealizada {
  private constructor(
    public readonly numero: number,
    public readonly peso: Peso | null,
    public readonly repeticiones: Repeticiones | null,
  ) {}

  static crear(datos: DatosSerieRealizada): SerieRealizada {
    if (!Number.isInteger(datos.numero) || datos.numero < 1) {
      throw new NumeroSerieInvalido();
    }

    return new SerieRealizada(
      datos.numero,
      datos.peso == null ? null : Peso.crear(datos.peso),
      datos.repeticiones == null
        ? null
        : Repeticiones.crear(datos.repeticiones),
    );
  }

  get tieneDatos(): boolean {
    return this.peso !== null || this.repeticiones !== null;
  }
}
