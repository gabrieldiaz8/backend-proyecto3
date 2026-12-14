import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { RegistroEntrenamiento } from '../../domain/registro-entrenamiento';
import { RegistroEntrenamientoRepository } from '../../domain/registro-entrenamiento.repository';
import type {
  GuardarRegistroDto,
  RegistroGuardadoDto,
} from '../dto/guardar-registro.dto';
import { PlanificacionRegistroPort } from '../ports/planificacion-registro.port';
import {
  exigirDiaDisponible,
  validarAlumnoRegistro,
  validarDiaYFecha,
} from '../validar-solicitud-registro';
import type { UsuarioRegistro } from '../validar-solicitud-registro';

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esArreglo(valor: unknown): valor is readonly unknown[] {
  return Array.isArray(valor);
}

function esObservacion(valor: unknown): boolean {
  return valor === undefined || valor === null || typeof valor === 'string';
}

function validarCarga(solicitud: GuardarRegistroDto): void {
  if (
    !esObjeto(solicitud) ||
    !esArreglo(solicitud.ejercicios) ||
    !esObservacion(solicitud.observacionGeneral)
  ) {
    throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
  }

  const ids = new Set<number>();
  const ejercicios: readonly unknown[] = solicitud.ejercicios;
  for (const ejercicio of ejercicios) {
    if (
      !esObjeto(ejercicio) ||
      typeof ejercicio.ejercicioRutinaId !== 'number' ||
      !Number.isSafeInteger(ejercicio.ejercicioRutinaId) ||
      ejercicio.ejercicioRutinaId <= 0 ||
      ids.has(ejercicio.ejercicioRutinaId) ||
      !esObservacion(ejercicio.observacion) ||
      !esArreglo(ejercicio.series) ||
      !Array.from(ejercicio.series).every(esObjeto)
    ) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }
    ids.add(ejercicio.ejercicioRutinaId);
  }
}

@Injectable()
export class GuardarRegistroUseCase {
  constructor(
    private readonly registros: RegistroEntrenamientoRepository,
    private readonly planificacion: PlanificacionRegistroPort,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    usuario: UsuarioRegistro,
    solicitud: GuardarRegistroDto,
  ): Promise<RegistroGuardadoDto> {
    const alumnoId = validarAlumnoRegistro(usuario);
    validarCarga(solicitud);
    const { diaId, ejercicios, observacionGeneral } = solicitud;
    const { hoy, fecha } = validarDiaYFecha(diaId, solicitud.fecha, this.reloj);
    const dia = await this.planificacion.consultarDia(
      alumnoId,
      diaId,
      fecha,
      hoy,
    );
    exigirDiaDisponible(dia);

    const previo = await this.registros.buscarPorAlumnoDiaYFecha(
      alumnoId,
      diaId,
      fecha,
    );
    const registro =
      previo?.registro ??
      RegistroEntrenamiento.crear(
        {
          alumnoId,
          diaId,
          fecha,
          ejercicios: dia.ejercicios.map(
            ({ ejercicioRutinaId, ejercicio, plan }) => ({
              ejercicioRutinaId,
              ejercicioBancoId: ejercicio.id,
              plan,
            }),
          ),
        },
        hoy,
      );

    const omitidos = registro.aplicarCarga(
      new Map(
        ejercicios.map(({ ejercicioRutinaId, series }) => [
          ejercicioRutinaId,
          series,
        ]),
      ),
      new Map(
        dia.ejercicios.map(({ ejercicioRutinaId, ejercicio }) => [
          ejercicioRutinaId,
          ejercicio.id,
        ]),
      ),
      {
        observacionGeneral,
        observacionesPorEjercicio: new Map(
          ejercicios.flatMap(({ ejercicioRutinaId, observacion }) =>
            observacion === undefined ? [] : [[ejercicioRutinaId, observacion]],
          ),
        ),
      },
    );

    const guardado = await this.registros.guardar(registro, previo?.version);
    return {
      registroId: guardado.registro.id,
      creado: previo === null,
      ejerciciosOmitidos: omitidos,
    };
  }
}
