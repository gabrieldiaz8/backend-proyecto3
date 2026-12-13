import { Rutina } from './rutina';
import {
  DuracionSuperponeConFuturaError,
  FechaInicioAnteriorAHoyError,
  SuperposicionConVigenteError,
  YaTieneFuturaError,
} from './errors/vigencia.errors';
import { sumarDias } from './fecha-calendario';

export class VigenciaService {
  recalcularRutinaFutura(
    rutinaVigenteModificada: Rutina,
    rutinasDelAlumno: readonly Rutina[],
    hoy: string,
  ): Rutina | null {
    if (rutinaVigenteModificada.situacion(hoy) !== 'VIGENTE') {
      return null;
    }

    const futura = rutinasDelAlumno.find(
      (rutina) =>
        rutina.id !== rutinaVigenteModificada.id &&
        rutina.situacion(hoy) === 'FUTURA',
    );
    if (!futura || futura.fechaInicio === null) {
      return null;
    }

    const fechaFinVigente = rutinaVigenteModificada.fechaFin();
    if (fechaFinVigente === null) {
      return null;
    }

    if (futura.fechaInicioFijada) {
      if (fechaFinVigente >= futura.fechaInicio) {
        throw new DuracionSuperponeConFuturaError();
      }
      return null;
    }

    const fechaPosteriorAlFin = sumarDias(fechaFinVigente, 1);
    const nuevaFechaInicio =
      fechaPosteriorAlFin < hoy ? hoy : fechaPosteriorAlFin;

    if (nuevaFechaInicio === futura.fechaInicio) {
      return null;
    }

    return futura.recalcularFechaInicio(nuevaFechaInicio, hoy);
  }

  validarCambioDuracion(
    rutinaModificada: Rutina,
    rutinasDelAlumno: readonly Rutina[],
    hoy: string,
  ): void {
    if (rutinaModificada.situacion(hoy) !== 'VIGENTE') {
      return;
    }

    const rutinaFutura = rutinasDelAlumno.find(
      (rutina) =>
        rutina.id !== rutinaModificada.id && rutina.situacion(hoy) === 'FUTURA',
    );
    const fechaFin = rutinaModificada.fechaFin();

    if (
      rutinaFutura?.fechaInicio !== null &&
      rutinaFutura?.fechaInicio !== undefined &&
      fechaFin !== null &&
      fechaFin >= rutinaFutura.fechaInicio
    ) {
      throw new DuracionSuperponeConFuturaError();
    }
  }

  proponerFechaInicio(rutinas: readonly Rutina[], hoy: string): string {
    const ultimaFechaFin = rutinas.reduce<string | null>(
      (fechaFinMasReciente, rutina) => {
        if (rutina.estadoPublicacion !== 'PUBLICADA') {
          return fechaFinMasReciente;
        }

        const fechaFin = rutina.fechaFin();
        if (
          fechaFin === null ||
          (fechaFinMasReciente !== null && fechaFin <= fechaFinMasReciente)
        ) {
          return fechaFinMasReciente;
        }

        return fechaFin;
      },
      null,
    );

    if (ultimaFechaFin === null) {
      return hoy;
    }

    const fechaPropuesta = sumarDias(ultimaFechaFin, 1);
    return fechaPropuesta < hoy ? hoy : fechaPropuesta;
  }

  publicar(
    borrador: Rutina,
    rutinasDelAlumno: readonly Rutina[],
    fechaInicioSolicitada: string | undefined,
    hoy: string,
  ): Rutina {
    const fechaInicio =
      fechaInicioSolicitada ?? this.proponerFechaInicio(rutinasDelAlumno, hoy);
    const publicada = borrador.publicar(
      fechaInicio,
      fechaInicioSolicitada !== undefined,
    );

    if (fechaInicio < hoy) {
      throw new FechaInicioAnteriorAHoyError();
    }

    const rutinasPublicadas = rutinasDelAlumno.filter(
      (rutina) => rutina.estadoPublicacion === 'PUBLICADA',
    );

    if (
      rutinasPublicadas.some((rutina) => rutina.situacion(hoy) === 'FUTURA')
    ) {
      throw new YaTieneFuturaError();
    }

    const vigente = rutinasPublicadas.find(
      (rutina) => rutina.situacion(hoy) === 'VIGENTE',
    );
    const fechaFinVigente = vigente?.fechaFin();
    if (fechaFinVigente !== undefined && fechaFinVigente !== null) {
      if (fechaInicio <= fechaFinVigente) {
        throw new SuperposicionConVigenteError();
      }
    }

    return publicada;
  }

  cambiarFechaInicio(
    rutinaFutura: Rutina,
    rutinasDelAlumno: readonly Rutina[],
    fechaInicio: string,
    hoy: string,
  ): Rutina {
    const modificada = rutinaFutura.cambiarFechaInicio(fechaInicio, hoy);
    const fechaFinVigente = rutinasDelAlumno
      .filter((rutina) => rutina.id !== rutinaFutura.id)
      .find((rutina) => rutina.situacion(hoy) === 'VIGENTE')
      ?.fechaFin();

    if (fechaFinVigente !== undefined && fechaFinVigente !== null) {
      if (fechaInicio <= fechaFinVigente) {
        throw new SuperposicionConVigenteError();
      }
    }

    return modificada;
  }
}
