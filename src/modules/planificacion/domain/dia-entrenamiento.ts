import {
  CambiosEjercicio,
  DatosAgregarEjercicio,
  EjercicioRutina,
} from './ejercicio-rutina';
import {
  EjercicioNoEncontrado,
  EjercicioRepetido,
  MENSAJE_NOMBRE_DIA_DEMASIADO_LARGO,
  NombreDiaInvalido,
} from './errors/estructura.errors';
import {
  activosEnOrden,
  insertarEnOrden,
  renumerar,
  soloEliminados,
} from './orden';
import type { Semana } from './semana-rutina';

const LARGO_MAXIMO_NOMBRE_DIA = 100;

export class NombreDia {
  private constructor(public readonly valor: string) {}

  static crear(valor: unknown): NombreDia {
    if (typeof valor !== 'string' || valor.trim().length === 0) {
      throw new NombreDiaInvalido();
    }

    const nombre = valor.trim();

    if (nombre.length > LARGO_MAXIMO_NOMBRE_DIA) {
      throw new NombreDiaInvalido(MENSAJE_NOMBRE_DIA_DEMASIADO_LARGO);
    }

    return new NombreDia(nombre);
  }
}

// Un campo undefined no cambia.
export interface CambiosDia {
  nombre?: unknown;
  orden?: unknown;
}

export interface DatosReconstituirDia {
  id: number;
  nombre: string;
  orden: number;
  eliminado: boolean;
  // Incluye los eliminados.
  ejercicios: readonly EjercicioRutina[];
}

// Inmutable: los cambios se piden a Rutina, que reemplaza el día.
export class DiaEntrenamiento {
  private constructor(
    public readonly id: number | null,
    public readonly nombre: NombreDia,
    public readonly orden: number,
    public readonly eliminado: boolean,
    // Incluye los eliminados: es lo que se persiste.
    public readonly todosLosEjercicios: readonly EjercicioRutina[],
  ) {}

  static crear(nombre: unknown, orden: number): DiaEntrenamiento {
    return new DiaEntrenamiento(
      null,
      NombreDia.crear(nombre),
      orden,
      false,
      [],
    );
  }

  static reconstituir(datos: DatosReconstituirDia): DiaEntrenamiento {
    return new DiaEntrenamiento(
      datos.id,
      NombreDia.crear(datos.nombre),
      datos.orden,
      datos.eliminado,
      [...datos.ejercicios],
    );
  }

  // Sin los eliminados y en orden.
  get ejercicios(): readonly EjercicioRutina[] {
    return activosEnOrden(this.todosLosEjercicios);
  }

  tieneEjercicio(ejercicioId: number): boolean {
    return this.ejercicios.some(({ id }) => id === ejercicioId);
  }

  conNombre(nombre: unknown): DiaEntrenamiento {
    return new DiaEntrenamiento(
      this.id,
      NombreDia.crear(nombre),
      this.orden,
      this.eliminado,
      this.todosLosEjercicios,
    );
  }

  conOrden(orden: number): DiaEntrenamiento {
    return new DiaEntrenamiento(
      this.id,
      this.nombre,
      orden,
      this.eliminado,
      this.todosLosEjercicios,
    );
  }

  comoEliminado(): DiaEntrenamiento {
    return new DiaEntrenamiento(
      this.id,
      this.nombre,
      this.orden,
      true,
      this.todosLosEjercicios.map((ejercicio) => ejercicio.comoEliminado()),
    );
  }

  conEjercicioAgregado(datos: DatosAgregarEjercicio): DiaEntrenamiento {
    const activos = this.ejercicios;

    if (
      activos.some(
        ({ ejercicioBancoId }) => ejercicioBancoId === datos.ejercicioBancoId,
      )
    ) {
      throw new EjercicioRepetido();
    }

    const ultimo = activos.length + 1;

    return this.conEjerciciosActivos(
      insertarEnOrden(
        activos,
        EjercicioRutina.crear(datos, ultimo),
        datos.orden === undefined ? ultimo : datos.orden,
      ),
    );
  }

  conEjercicioModificado(
    ejercicioId: number,
    cambios: CambiosEjercicio,
  ): DiaEntrenamiento {
    const actual = this.buscarEjercicio(ejercicioId);

    return this.conEjerciciosActivos(
      insertarEnOrden(
        this.ejercicios.filter(({ id }) => id !== ejercicioId),
        actual.conDatos(cambios),
        cambios.orden === undefined ? actual.orden : cambios.orden,
      ),
    );
  }

  sinEjercicio(ejercicioId: number): DiaEntrenamiento {
    const quitado = this.buscarEjercicio(ejercicioId).comoEliminado();

    return this.conEjerciciosActivos(
      renumerar(this.ejercicios.filter(({ id }) => id !== ejercicioId)),
      [quitado],
    );
  }

  conSeriesDeEjercicio(
    ejercicioId: number,
    semana: Semana,
    repeticiones: readonly unknown[],
  ): DiaEntrenamiento {
    const actualizado = this.buscarEjercicio(ejercicioId).conSeriesDeSemana(
      semana,
      repeticiones,
    );

    return this.conTodosLosEjercicios(
      this.todosLosEjercicios.map((ejercicio) =>
        ejercicio.id === ejercicioId ? actualizado : ejercicio,
      ),
    );
  }

  // US-08: las series de cada ejercicio activo en el origen reemplazan las
  // del destino. Los ejercicios eliminados no se copian.
  conSemanaCopiada(origen: Semana, destino: Semana): DiaEntrenamiento {
    return this.conTodosLosEjercicios(
      this.todosLosEjercicios.map((ejercicio) =>
        ejercicio.eliminado
          ? ejercicio
          : ejercicio.conSeriesDeSemana(
              destino,
              ejercicio
                .seriesDeSemana(origen.valor)
                .map(({ repeticiones }) => repeticiones),
            ),
      ),
    );
  }

  // Incluye los ejercicios eliminados: tampoco conservan semanas sobrantes.
  sinSemanasPosteriores(semana: number): DiaEntrenamiento {
    return this.conTodosLosEjercicios(
      this.todosLosEjercicios.map((ejercicio) =>
        ejercicio.sinSemanasPosteriores(semana),
      ),
    );
  }

  private buscarEjercicio(ejercicioId: number): EjercicioRutina {
    const ejercicio = this.ejercicios.find(({ id }) => id === ejercicioId);

    if (!ejercicio) {
      throw new EjercicioNoEncontrado();
    }

    return ejercicio;
  }

  private conEjerciciosActivos(
    activos: readonly EjercicioRutina[],
    quitados: readonly EjercicioRutina[] = [],
  ): DiaEntrenamiento {
    return this.conTodosLosEjercicios([
      ...activos,
      ...soloEliminados(this.todosLosEjercicios),
      ...quitados,
    ]);
  }

  private conTodosLosEjercicios(
    ejercicios: readonly EjercicioRutina[],
  ): DiaEntrenamiento {
    return new DiaEntrenamiento(
      this.id,
      this.nombre,
      this.orden,
      this.eliminado,
      ejercicios,
    );
  }
}
