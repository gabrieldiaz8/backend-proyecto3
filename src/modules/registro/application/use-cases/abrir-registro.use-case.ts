import { Injectable } from '@nestjs/common';
import { Reloj } from '../../../common/domain/reloj';
import { RegistroEntrenamientoRepository } from '../../domain/registro-entrenamiento.repository';
import type {
  AbrirRegistroDto,
  RegistroAbiertoDto,
} from '../dto/abrir-registro.dto';
import { PlanificacionRegistroPort } from '../ports/planificacion-registro.port';
import { UltimaCargaPort } from '../ports/ultima-carga.port';

import {
  exigirDiaDisponible,
  validarAlumnoRegistro,
  validarDiaYFecha,
} from '../validar-solicitud-registro';
import type { UsuarioRegistro } from '../validar-solicitud-registro';

@Injectable()
export class AbrirRegistroUseCase {
  constructor(
    private readonly registros: RegistroEntrenamientoRepository,
    private readonly planificacion: PlanificacionRegistroPort,
    private readonly ultimaCarga: UltimaCargaPort,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    usuario: UsuarioRegistro,
    solicitud: AbrirRegistroDto,
  ): Promise<RegistroAbiertoDto> {
    const alumnoId = validarAlumnoRegistro(usuario);
    const { diaId } = solicitud;
    const { hoy, fecha } = validarDiaYFecha(diaId, solicitud.fecha, this.reloj);
    const dia = await this.planificacion.consultarDia(
      alumnoId,
      diaId,
      fecha,
      hoy,
    );
    exigirDiaDisponible(dia);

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
