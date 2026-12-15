import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import {
  ERROR_REGISTRO_NO_EXISTE,
  ERROR_SIN_ACCESO_AL_ALUMNO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import type { RegistroDetalleConsultaDto } from '../dto/registro-detalle-consulta.dto';
import { EJERCICIOS_BANCO_PORT } from '../ports/ejercicios-banco.port';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import { NOMBRES_PLANIFICACION_PORT } from '../ports/nombres-planificacion.port';
import type { NombresPlanificacionPort } from '../ports/nombres-planificacion.port';
import { REGISTROS_LECTURA_PORT } from '../ports/registros-lectura.port';
import type { RegistrosLecturaPort } from '../ports/registros-lectura.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

@Injectable()
export class ObtenerDetalleRegistroService {
  constructor(
    private readonly validarAcceso: ValidarAccesoAlumnoService,
    @Inject(REGISTROS_LECTURA_PORT)
    private readonly registros: RegistrosLecturaPort,
    @Inject(NOMBRES_PLANIFICACION_PORT)
    private readonly planificacion: NombresPlanificacionPort,
    @Inject(EJERCICIOS_BANCO_PORT)
    private readonly banco: EjerciciosBancoPort,
  ) {}

  async obtener(
    usuario: UsuarioConsultante,
    registroId: number,
  ): Promise<RegistroDetalleConsultaDto> {
    if (!esIdPersistente(registroId)) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const registro = await this.registros.obtenerDetalle(registroId);
    if (registro === null) {
      throw new DomainError('NO_ENCONTRADO', ERROR_REGISTRO_NO_EXISTE);
    }

    const alumnoAutorizado = await this.validarAcceso.resolverAlumnoId(
      usuario,
      registro.alumnoId,
    );
    if (alumnoAutorizado !== registro.alumnoId) {
      throw new DomainError('SIN_PERMISO', ERROR_SIN_ACCESO_AL_ALUMNO);
    }

    const dias = await this.planificacion.obtenerNombresDeDias([
      registro.diaId,
    ]);
    const dia = dias.find(({ diaId }) => diaId === registro.diaId);
    const ejercicioIds = [
      ...new Set(
        registro.ejercicios.map(({ ejercicioBancoId }) => ejercicioBancoId),
      ),
    ];
    const ejerciciosBanco = ejercicioIds.length
      ? await this.banco.buscarPorIds(ejercicioIds)
      : [];
    const nombresPorId = new Map(
      ejerciciosBanco.map(({ id, nombre }) => [id, nombre]),
    );

    return {
      id: registro.id,
      fecha: registro.fecha,
      dia: { id: registro.diaId, nombre: dia?.nombreDia ?? null },
      rutinaNombre: dia?.nombreRutina ?? null,
      observacionGeneral: registro.observacionGeneral,
      ejercicios: registro.ejercicios.map((ejercicio) => ({
        ejercicioRutinaId: ejercicio.ejercicioRutinaId,
        ejercicio: {
          id: ejercicio.ejercicioBancoId,
          nombre: nombresPorId.get(ejercicio.ejercicioBancoId) ?? null,
        },
        observacion: ejercicio.observacion,
        plan: ejercicio.plan,
        series: ejercicio.series,
      })),
    };
  }
}
