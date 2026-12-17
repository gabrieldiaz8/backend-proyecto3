import { Inject, Injectable } from '@nestjs/common';
import type { RegistroListadoDto } from '../dto/registro-listado.dto';
import { NOMBRES_PLANIFICACION_PORT } from '../ports/nombres-planificacion.port';
import type { NombresPlanificacionPort } from '../ports/nombres-planificacion.port';
import { REGISTROS_LECTURA_PORT } from '../ports/registros-lectura.port';
import type { RegistrosLecturaPort } from '../ports/registros-lectura.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

@Injectable()
export class ListarRegistrosService {
  constructor(
    private readonly validarAcceso: ValidarAccesoAlumnoService,
    @Inject(REGISTROS_LECTURA_PORT)
    private readonly registros: RegistrosLecturaPort,
    @Inject(NOMBRES_PLANIFICACION_PORT)
    private readonly nombresPlanificacion: NombresPlanificacionPort,
  ) {}

  async listar(
    usuario: UsuarioConsultante,
    alumnoIdSolicitado?: number,
  ): Promise<RegistroListadoDto[]> {
    const alumnoId = await this.validarAcceso.resolverAlumnoId(
      usuario,
      alumnoIdSolicitado,
    );
    const registros = await this.registros.listarPorAlumno(alumnoId);

    if (registros.length === 0) {
      return [];
    }

    const diaIds = [...new Set(registros.map(({ diaId }) => diaId))];
    const nombres =
      await this.nombresPlanificacion.obtenerNombresDeDias(diaIds);
    const nombresPorDia = new Map(nombres.map((dia) => [dia.diaId, dia]));

    return registros.map(({ id, fecha, diaId }) => {
      const nombresDelDia = nombresPorDia.get(diaId);
      return {
        id,
        fecha,
        diaNombre: nombresDelDia?.nombreDia ?? null,
        rutinaNombre: nombresDelDia?.nombreRutina ?? null,
      };
    });
  }
}
