import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import {
  DescripcionRutinaInvalida,
  DuracionRutinaInvalida,
  MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
  NombreRutinaInvalido,
  RutinaFinalizada,
} from './errors/rutina.errors';
import { diasEntre, sumarDias } from './fecha-calendario';

const LARGO_MAXIMO_NOMBRE = 100;
const LARGO_MAXIMO_DESCRIPCION = 500;
const MAX_DURACION_SEMANAS = 52;
const DIAS_POR_SEMANA = 7;

const MENSAJE_RUTINA_INCOHERENTE =
  'Rutina inválida: el estado de publicación no coincide con la fecha de inicio.';

export const ESTADOS_PUBLICACION = ['BORRADOR', 'PUBLICADA'] as const;
export type EstadoPublicacion = (typeof ESTADOS_PUBLICACION)[number];

export type SituacionRutina = 'BORRADOR' | 'FUTURA' | 'VIGENTE' | 'FINALIZADA';

export class NombreRutina {
  private constructor(public readonly valor: string) {}

  static crear(valor: unknown): NombreRutina {
    if (typeof valor !== 'string' || valor.trim().length === 0) {
      throw new NombreRutinaInvalido();
    }

    const nombre = valor.trim();

    if (nombre.length > LARGO_MAXIMO_NOMBRE) {
      throw new NombreRutinaInvalido(MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO);
    }

    return new NombreRutina(nombre);
  }
}

export class DescripcionRutina {
  private constructor(public readonly valor: string) {}

  static crear(valor: unknown): DescripcionRutina | null {
    if (valor === undefined || valor === null) {
      return null;
    }

    if (typeof valor !== 'string') {
      throw new DescripcionRutinaInvalida(ERROR_VALIDACION_POR_DEFECTO);
    }

    const descripcion = valor.trim();

    if (descripcion.length === 0) {
      return null;
    }

    if (descripcion.length > LARGO_MAXIMO_DESCRIPCION) {
      throw new DescripcionRutinaInvalida(
        MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
      );
    }

    return new DescripcionRutina(descripcion);
  }
}

export class DuracionSemanas {
  private constructor(public readonly valor: number) {}

  static crear(valor: unknown): DuracionSemanas {
    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 1) {
      throw new DuracionRutinaInvalida();
    }

    if (valor > MAX_DURACION_SEMANAS) {
      throw new DuracionRutinaInvalida(MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA);
    }

    return new DuracionSemanas(valor);
  }
}

export interface DatosCrearBorrador {
  alumnoId: number;
  nombre: unknown;
  descripcion?: unknown;
  duracionSemanas: unknown;
}

export interface DatosReconstituirRutina {
  id: number;
  alumnoId: number;
  nombre: string;
  descripcion: string | null;
  fechaInicio: string | null;
  fechaInicioFijada: boolean;
  duracionSemanas: number;
  estadoPublicacion: EstadoPublicacion;
}

export class Rutina {
  private constructor(
    public readonly id: number | null,
    public readonly alumnoId: number,
    public readonly nombre: NombreRutina,
    public readonly descripcion: DescripcionRutina | null,
    public readonly fechaInicio: string | null,
    public readonly fechaInicioFijada: boolean,
    public readonly duracionSemanas: DuracionSemanas,
    public readonly estadoPublicacion: EstadoPublicacion,
  ) {
    // Un borrador no tiene fechas y una rutina publicada siempre tiene inicio.
    if ((estadoPublicacion === 'BORRADOR') !== (fechaInicio === null)) {
      throw new Error(MENSAJE_RUTINA_INCOHERENTE);
    }
  }

  static crearBorrador(datos: DatosCrearBorrador): Rutina {
    return new Rutina(
      null,
      datos.alumnoId,
      NombreRutina.crear(datos.nombre),
      DescripcionRutina.crear(datos.descripcion),
      null,
      false,
      DuracionSemanas.crear(datos.duracionSemanas),
      'BORRADOR',
    );
  }

  // Rearma una rutina ya guardada. Para crear una nueva, usar crearBorrador.
  static reconstituir(datos: DatosReconstituirRutina): Rutina {
    return new Rutina(
      datos.id,
      datos.alumnoId,
      NombreRutina.crear(datos.nombre),
      DescripcionRutina.crear(datos.descripcion),
      datos.fechaInicio,
      datos.fechaInicioFijada,
      DuracionSemanas.crear(datos.duracionSemanas),
      datos.estadoPublicacion,
    );
  }

  // Última fecha incluida en la rutina. Es null en un borrador.
  fechaFin(): string | null {
    if (this.fechaInicio === null) {
      return null;
    }

    return sumarDias(
      this.fechaInicio,
      this.duracionSemanas.valor * DIAS_POR_SEMANA - 1,
    );
  }

  situacion(hoy: string): SituacionRutina {
    const fechaFin = this.fechaFin();

    if (this.fechaInicio === null || fechaFin === null) {
      return 'BORRADOR';
    }

    // YYYY-MM-DD se ordena igual como texto que como fecha.
    if (this.fechaInicio > hoy) {
      return 'FUTURA';
    }

    return fechaFin < hoy ? 'FINALIZADA' : 'VIGENTE';
  }

  // Semana de la rutina a la que corresponde la fecha. Es null en un borrador.
  // No controla que la fecha esté dentro del período de la rutina.
  semanaDe(fecha: string): number | null {
    if (this.fechaInicio === null) {
      return null;
    }

    return Math.floor(diasEntre(this.fechaInicio, fecha) / DIAS_POR_SEMANA) + 1;
  }

  // Toda escritura sobre la rutina debe pasar por acá (RN-08).
  asegurarEditable(hoy: string): void {
    if (this.situacion(hoy) === 'FINALIZADA') {
      throw new RutinaFinalizada();
    }
  }
}
