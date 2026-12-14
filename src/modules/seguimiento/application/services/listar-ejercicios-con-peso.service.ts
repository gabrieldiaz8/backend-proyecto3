import { Inject, Injectable } from '@nestjs/common';
import type { EjercicioProgresionDto } from '../dto/ejercicio-progresion.dto';
import { EJERCICIOS_BANCO_PORT } from '../ports/ejercicios-banco.port';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import { PESOS_REGISTRADOS_PORT } from '../ports/pesos-registrados.port';
import type { PesosRegistradosPort } from '../ports/pesos-registrados.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

const ORDEN_NOMBRES = new Intl.Collator('es', { sensitivity: 'base' });

function compararEjercicios(
  a: EjercicioProgresionDto,
  b: EjercicioProgresionDto,
): number {
  if (a.nombre === null) {
    return b.nombre === null ? a.ejercicioId - b.ejercicioId : 1;
  }
  if (b.nombre === null) {
    return -1;
  }
  return (
    ORDEN_NOMBRES.compare(a.nombre, b.nombre) || a.ejercicioId - b.ejercicioId
  );
}

@Injectable()
export class ListarEjerciciosConPesoService {
  constructor(
    private readonly validarAcceso: ValidarAccesoAlumnoService,
    @Inject(PESOS_REGISTRADOS_PORT)
    private readonly pesosRegistrados: PesosRegistradosPort,
    @Inject(EJERCICIOS_BANCO_PORT)
    private readonly banco: EjerciciosBancoPort,
  ) {}

  async listar(
    usuario: UsuarioConsultante,
    alumnoIdSolicitado?: number,
  ): Promise<EjercicioProgresionDto[]> {
    const alumnoId = await this.validarAcceso.resolverAlumnoId(
      usuario,
      alumnoIdSolicitado,
    );
    const ids = await this.pesosRegistrados.listarEjercicioIdsConPeso(alumnoId);
    if (ids.length === 0) {
      return [];
    }

    const ejerciciosBanco = await this.banco.buscarPorIds(ids);
    const nombresPorId = new Map(
      ejerciciosBanco.map(({ id, nombre }) => [id, nombre]),
    );

    return ids
      .map((ejercicioId) => ({
        ejercicioId,
        nombre: nombresPorId.get(ejercicioId) ?? null,
      }))
      .sort(compararEjercicios);
  }
}
