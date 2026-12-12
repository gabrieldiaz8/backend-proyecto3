import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import {
  ERROR_SIN_PERMISO_ROL,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../common/domain/mensajes-error';
import { Reloj } from '../../common/domain/reloj';
import type { RolCuenta } from '../../identidad/domain/cuenta';
import { FechaRegistro } from '../domain/fecha-registro';
import { RegistroEntrenamientoRepository } from '../domain/registro-entrenamiento.repository';
import type {
  AbrirRegistroDto,
  RegistroAbiertoDto,
} from './abrir-registro.dto';
import { PlanificacionRegistroPort } from './planificacion-registro.port';
import { UltimaCargaPort } from './ultima-carga.port';

const ERRORES_PLANIFICACION = {
  DIA_AJENO_A_RUTINA_VIGENTE: 'El día no pertenece a tu rutina vigente.',
  DIA_ELIMINADO: 'El día ya no forma parte de tu rutina.',
  FECHA_FUERA_DE_PERIODO: 'La fecha no corresponde al período de tu rutina.',
};

@Injectable()
export class AbrirRegistroUseCase {
  constructor(
    private readonly registros: RegistroEntrenamientoRepository,
    private readonly planificacion: PlanificacionRegistroPort,
    private readonly ultimaCarga: UltimaCargaPort,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    usuario: { rol: RolCuenta; alumnoId?: number },
    solicitud: AbrirRegistroDto,
  ): Promise<RegistroAbiertoDto> {
    const { rol, alumnoId } = usuario;
    if (
      rol !== 'ALUMNO' ||
      alumnoId === undefined ||
      !Number.isSafeInteger(alumnoId) ||
      alumnoId <= 0
    ) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_PERMISO_ROL);
    }

    const { diaId } = solicitud;
    if (!Number.isSafeInteger(diaId) || diaId <= 0) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const hoy = this.reloj.hoy();
    const fecha = FechaRegistro.crear(solicitud.fecha, hoy).valor;
    const dia = await this.planificacion.consultarDia(
      alumnoId,
      diaId,
      fecha,
      hoy,
    );
    if (dia.estado !== 'DISPONIBLE') {
      throw new DomainError('VALIDACION', ERRORES_PLANIFICACION[dia.estado]);
    }

    const guardado = await this.registros.buscarPorAlumnoDiaYFecha(
      alumnoId,
      diaId,
      fecha,
    );
    const registro = guardado?.registro;
    const registradosPorId = new Map(
      registro?.ejercicios.map((ejercicio) => [
        ejercicio.ejercicioRutinaId,
        ejercicio,
      ]),
    );
    const ejercicios = await Promise.all(
      dia.ejercicios.map(async ({ ejercicioRutinaId, ejercicio, plan }) => {
        const registrado = registradosPorId.get(ejercicioRutinaId);
        return {
          ejercicioRutinaId,
          ejercicio,
          plan: registro ? (registrado?.plan ?? null) : plan,
          ultimaCarga: await this.ultimaCarga.buscarAnterior(
            alumnoId,
            ejercicio.id,
            fecha,
          ),
          observacion: registrado?.observacion ?? null,
          series: (registrado?.series ?? []).map(
            ({ numero, peso, repeticiones }) => ({
              numero,
              peso: peso?.valor ?? null,
              repeticiones: repeticiones?.valor ?? null,
            }),
          ),
        };
      }),
    );

    return {
      registroId: registro?.id ?? null,
      dia: { id: diaId, nombre: dia.nombreDia },
      fecha,
      observacionGeneral: registro?.observacionGeneral ?? null,
      ejercicios,
    };
  }
}
