import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { CambiosDia, DiaEntrenamiento } from './dia-entrenamiento';
import { CambiosEjercicio, DatosAgregarEjercicio } from './ejercicio-rutina';
import {
  DiaNoEncontrado,
  EjercicioNoEncontrado,
} from './errors/estructura.errors';
import {
  DescripcionRutinaInvalida,
  DuracionRutinaInvalida,
  MENSAJE_DESCRIPCION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_DURACION_RUTINA_DEMASIADO_LARGA,
  MENSAJE_NOMBRE_RUTINA_DEMASIADO_LARGO,
  NombreRutinaInvalido,
  RutinaNoSePuedeAcortarPorRegistros,
  RutinaNoEsFutura,
  RutinaNoEsBorrador,
  RutinaFinalizada,
  RutinaSinEjercicios,
  RutinaNoSePuedeEliminar,
} from './errors/rutina.errors';
import { FechaInicioAnteriorAHoyError } from './errors/vigencia.errors';
import { SinSemanaSiguiente } from './errors/configuracion-semanal.errors';
import { diasEntre, sumarDias } from './fecha-calendario';
import { DatosSemanaRutina, Semana, SemanaRutina } from './semana-rutina';
import {
  activosEnOrden,
  insertarEnOrden,
  renumerar,
  soloEliminados,
} from './orden';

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
  // Incluye los eliminados.
  dias?: readonly DiaEntrenamiento[];
  // Solo las semanas guardadas; las demás no tienen RIR.
  semanas?: readonly DatosSemanaRutina[];
}

export interface CambiosDatosRutina {
  nombre?: unknown;
  descripcion?: unknown;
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
    private estructura: readonly DiaEntrenamiento[],
    private semanasConfiguradas: readonly SemanaRutina[],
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
      [],
      [],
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
      [...(datos.dias ?? [])],
      (datos.semanas ?? []).map((semana) => SemanaRutina.reconstituir(semana)),
    );
  }

  // Publica una copia del borrador; las reglas entre rutinas se validan fuera.
  publicar(fechaInicio: string, fechaInicioFijada: boolean): Rutina {
    if (this.estadoPublicacion !== 'BORRADOR') {
      throw new RutinaNoEsBorrador();
    }

    const tieneEjercicios = this.dias.some((dia) => dia.ejercicios.length > 0);
    if (!tieneEjercicios) {
      throw new RutinaSinEjercicios();
    }

    return new Rutina(
      this.id,
      this.alumnoId,
      this.nombre,
      this.descripcion,
      fechaInicio,
      fechaInicioFijada,
      this.duracionSemanas,
      'PUBLICADA',
      this.estructura,
      this.semanasConfiguradas,
    );
  }

  asegurarEliminable(): void {
    if (this.estadoPublicacion !== 'BORRADOR') {
      throw new RutinaNoSePuedeEliminar();
    }
  }

  modificarDatos(cambios: CambiosDatosRutina, hoy: string): Rutina {
    this.asegurarEditable(hoy);

    return new Rutina(
      this.id,
      this.alumnoId,
      cambios.nombre === undefined
        ? this.nombre
        : NombreRutina.crear(cambios.nombre),
      cambios.descripcion === undefined
        ? this.descripcion
        : DescripcionRutina.crear(cambios.descripcion),
      this.fechaInicio,
      this.fechaInicioFijada,
      this.duracionSemanas,
      this.estadoPublicacion,
      this.estructura,
      this.semanasConfiguradas,
    );
  }

  // RN-08, RN-25, RN-33 y RN-34. La fecha llega desde el puerto de Registro;
  // Planificación calcula la semana para mantener la regla en este agregado.
  cambiarDuracion(
    nuevaDuracion: unknown,
    fechaUltimoRegistro: string | null,
    hoy: string,
  ): Rutina {
    this.asegurarEditable(hoy);

    const duracion = DuracionSemanas.crear(nuevaDuracion);
    if (
      duracion.valor < this.duracionSemanas.valor &&
      fechaUltimoRegistro !== null
    ) {
      const ultimaSemana = this.semanaDe(fechaUltimoRegistro);
      if (ultimaSemana !== null && duracion.valor < ultimaSemana) {
        throw new RutinaNoSePuedeAcortarPorRegistros(ultimaSemana);
      }
    }

    const modificada = new Rutina(
      this.id,
      this.alumnoId,
      this.nombre,
      this.descripcion,
      this.fechaInicio,
      this.fechaInicioFijada,
      duracion,
      this.estadoPublicacion,
      this.estructura,
      this.semanasConfiguradas,
    );

    if (duracion.valor < this.duracionSemanas.valor) {
      modificada.descartarSemanasPosteriores(duracion.valor);
    }

    return modificada;
  }

  cambiarFechaInicio(fechaInicio: string, hoy: string): Rutina {
    if (this.situacion(hoy) !== 'FUTURA') {
      throw new RutinaNoEsFutura();
    }

    if (fechaInicio < hoy) {
      throw new FechaInicioAnteriorAHoyError();
    }

    return new Rutina(
      this.id,
      this.alumnoId,
      this.nombre,
      this.descripcion,
      fechaInicio,
      true,
      this.duracionSemanas,
      this.estadoPublicacion,
      this.estructura,
      this.semanasConfiguradas,
    );
  }

  // Reajusta una fecha propuesta por el sistema; no la marca como fijada.
  recalcularFechaInicio(fechaInicio: string, hoy: string): Rutina {
    if (this.situacion(hoy) !== 'FUTURA') {
      throw new RutinaNoEsFutura();
    }
    if (this.fechaInicioFijada) {
      throw new Error(
        'No se puede recalcular una fecha fijada por el entrenador.',
      );
    }
    if (fechaInicio < hoy) {
      throw new FechaInicioAnteriorAHoyError();
    }

    return new Rutina(
      this.id,
      this.alumnoId,
      this.nombre,
      this.descripcion,
      fechaInicio,
      false,
      this.duracionSemanas,
      this.estadoPublicacion,
      this.estructura,
      this.semanasConfiguradas,
    );
  }

  // Días de entrenamiento sin los eliminados y en orden.
  get dias(): readonly DiaEntrenamiento[] {
    return activosEnOrden(this.estructura);
  }

  // Incluye los eliminados: es lo que se persiste.
  get todosLosDias(): readonly DiaEntrenamiento[] {
    return this.estructura;
  }

  agregarDia(nombre: unknown, hoy: string): void {
    this.asegurarEditable(hoy);

    const activos = this.dias;

    this.reemplazarActivos([
      ...activos,
      DiaEntrenamiento.crear(nombre, activos.length + 1),
    ]);
  }

  modificarDia(diaId: number, cambios: CambiosDia, hoy: string): void {
    this.asegurarEditable(hoy);

    const actual = this.buscarDia(diaId);

    this.reemplazarActivos(
      insertarEnOrden(
        this.dias.filter(({ id }) => id !== diaId),
        cambios.nombre === undefined
          ? actual
          : actual.conNombre(cambios.nombre),
        cambios.orden === undefined ? actual.orden : cambios.orden,
      ),
    );
  }

  // Borrado lógico del día y de sus ejercicios (RN-09).
  quitarDia(diaId: number, hoy: string): void {
    this.asegurarEditable(hoy);

    const quitado = this.buscarDia(diaId).comoEliminado();

    this.reemplazarActivos(
      renumerar(this.dias.filter(({ id }) => id !== diaId)),
      [quitado],
    );
  }

  agregarEjercicio(
    diaId: number,
    datos: DatosAgregarEjercicio,
    hoy: string,
  ): void {
    this.asegurarEditable(hoy);
    this.reemplazarDia(this.buscarDia(diaId).conEjercicioAgregado(datos));
  }

  modificarEjercicio(
    ejercicioId: number,
    cambios: CambiosEjercicio,
    hoy: string,
  ): void {
    this.asegurarEditable(hoy);
    this.reemplazarDia(
      this.buscarDiaDeEjercicio(ejercicioId).conEjercicioModificado(
        ejercicioId,
        cambios,
      ),
    );
  }

  // Borrado lógico (RN-09).
  quitarEjercicio(ejercicioId: number, hoy: string): void {
    this.asegurarEditable(hoy);
    this.reemplazarDia(
      this.buscarDiaDeEjercicio(ejercicioId).sinEjercicio(ejercicioId),
    );
  }

  // Semanas con RIR guardado, en orden. Es lo que se persiste.
  get semanas(): readonly SemanaRutina[] {
    return [...this.semanasConfiguradas].sort((a, b) => a.numero - b.numero);
  }

  // Reemplaza las series del ejercicio en esa semana; una lista vacía la deja
  // sin series. No toca otras semanas ni otros ejercicios.
  configurarSeries(
    ejercicioId: number,
    semana: unknown,
    repeticiones: readonly unknown[],
    hoy: string,
  ): void {
    this.asegurarEditable(hoy);

    const semanaValida = this.semanaValida(semana);

    this.reemplazarDia(
      this.buscarDiaDeEjercicio(ejercicioId).conSeriesDeEjercicio(
        ejercicioId,
        semanaValida,
        repeticiones,
      ),
    );
  }

  // RN-22: el RIR es de la semana, común a todos los ejercicios. null lo borra.
  configurarRir(semana: unknown, rir: unknown, hoy: string): void {
    this.asegurarEditable(hoy);

    this.semanasConfiguradas = this.conRirDeSemana(
      this.semanaValida(semana).valor,
      rir,
    );
  }

  // US-08: las series de todos los ejercicios y el RIR de la semana de origen
  // reemplazan los de la siguiente. Todo o nada: se arma la configuración
  // nueva completa y recién después se asigna.
  copiarSemanaASiguiente(semana: unknown, hoy: string): void {
    this.asegurarEditable(hoy);

    const origen = this.semanaValida(semana);
    if (origen.valor === this.duracionSemanas.valor) {
      throw new SinSemanaSiguiente();
    }
    const destino = this.semanaValida(origen.valor + 1);
    const rir = this.rirDeSemana(origen.valor);
    const tieneSemanaDestino = this.semanasConfiguradas.some(
      ({ numero }) => numero === destino.valor,
    );

    const estructura = this.estructura.map((dia) =>
      dia.eliminado ? dia : dia.conSemanaCopiada(origen, destino),
    );
    // Sin RIR en ninguna de las dos no hay nada que guardar para el destino.
    const semanas =
      rir === null && !tieneSemanaDestino
        ? this.semanasConfiguradas
        : this.conRirDeSemana(destino.valor, rir);

    this.estructura = estructura;
    this.semanasConfiguradas = semanas;
  }

  // Sin RIR configurado devuelve null, nunca un error.
  rirDeSemana(semana: number): number | null {
    const configurada = this.semanasConfiguradas.find(
      ({ numero }) => numero === semana,
    );

    return configurada?.rir?.valor ?? null;
  }

  // RN-33: descarta series y RIR de las semanas posteriores a la indicada. El
  // RIR queda en null, como al borrarlo: la semana no se quita. No cambia la
  // duración ni controla registros ni RN-08: eso lo hace quien acorta.
  descartarSemanasPosteriores(semana: number): void {
    this.estructura = this.estructura.map((dia) =>
      dia.sinSemanasPosteriores(semana),
    );
    this.semanasConfiguradas = this.semanasConfiguradas.map((actual) =>
      actual.numero <= semana
        ? actual
        : SemanaRutina.crear(actual.numero, null, actual.id),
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

  private semanaValida(semana: unknown): Semana {
    return Semana.crear(semana, this.duracionSemanas.valor);
  }

  // Semanas con el RIR fijado en la indicada; si ya existía, conserva su id.
  private conRirDeSemana(numero: number, rir: unknown): SemanaRutina[] {
    const actual = this.semanasConfiguradas.find(
      (semanaRutina) => semanaRutina.numero === numero,
    );

    return [
      ...this.semanasConfiguradas.filter((otra) => otra.numero !== numero),
      SemanaRutina.crear(numero, rir, actual?.id ?? null),
    ];
  }

  private buscarDia(diaId: number): DiaEntrenamiento {
    const dia = this.dias.find(({ id }) => id === diaId);

    if (!dia) {
      throw new DiaNoEncontrado();
    }

    return dia;
  }

  private buscarDiaDeEjercicio(ejercicioId: number): DiaEntrenamiento {
    const dia = this.dias.find((candidato) =>
      candidato.tieneEjercicio(ejercicioId),
    );

    if (!dia) {
      throw new EjercicioNoEncontrado();
    }

    return dia;
  }

  private reemplazarDia(nuevo: DiaEntrenamiento): void {
    this.estructura = this.estructura.map((dia) =>
      dia.id === nuevo.id ? nuevo : dia,
    );
  }

  private reemplazarActivos(
    activos: readonly DiaEntrenamiento[],
    quitados: readonly DiaEntrenamiento[] = [],
  ): void {
    this.estructura = [
      ...activos,
      ...soloEliminados(this.estructura),
      ...quitados,
    ];
  }
}
