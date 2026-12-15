import { DomainError } from '../../common/domain/domain.error';
import {
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../common/domain/mensajes-error';
import type { Reloj } from '../../common/domain/reloj';
import type { RolCuenta } from '../../identidad/domain/cuenta';
import { FechaRegistro } from '../domain/fecha-registro';
import type { PlanificacionParaRegistro } from './ports/planificacion-registro.port';

const ERRORES_PLANIFICACION = {
  DIA_AJENO_A_RUTINA_VIGENTE: 'El día no pertenece a tu rutina vigente.',
  DIA_ELIMINADO: 'El día ya no forma parte de tu rutina.',
  FECHA_FUERA_DE_PERIODO: 'La fecha no corresponde al período de tu rutina.',
};

export interface UsuarioRegistro {
  rol: RolCuenta;
  alumnoId?: number;
}

export function validarAlumnoRegistro({
  rol,
  alumnoId,
}: UsuarioRegistro): number {
  if (
    rol !== 'ALUMNO' ||
    alumnoId === undefined ||
    !Number.isSafeInteger(alumnoId) ||
    alumnoId <= 0
  ) {
    throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
  }
  return alumnoId;
}

export function validarDiaYFecha(
  diaId: number,
  fechaSolicitada: string,
  reloj: Reloj,
): { hoy: string; fecha: string } {
  if (!Number.isSafeInteger(diaId) || diaId <= 0) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }
  const hoy = reloj.hoy();
  return { hoy, fecha: FechaRegistro.crear(fechaSolicitada, hoy).valor };
}

export function exigirDiaDisponible(
  dia: PlanificacionParaRegistro,
): asserts dia is Extract<PlanificacionParaRegistro, { estado: 'DISPONIBLE' }> {
  if (dia.estado !== 'DISPONIBLE') {
    throw new DomainError('VALIDACION', ERRORES_PLANIFICACION[dia.estado]);
  }
}
