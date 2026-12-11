import { Inject, Injectable } from '@nestjs/common';
import { RegistroLecturaService } from '../../../registro/infrastructure/services/registro-lectura.service';
import type {
  RegistroDetalleDto,
  RegistroResumenDto,
  RegistrosLecturaPort,
} from '../../application/ports/registros-lectura.port';

@Injectable()
export class RegistroLecturaAdapter implements RegistrosLecturaPort {
  constructor(
    @Inject(RegistroLecturaService)
    private readonly lectura: Pick<
      RegistroLecturaService,
      'listarPorAlumno' | 'obtenerDetalle'
    >,
  ) {}

  listarPorAlumno(alumnoId: number): Promise<RegistroResumenDto[]> {
    return this.lectura.listarPorAlumno(alumnoId);
  }

  obtenerDetalle(registroId: number): Promise<RegistroDetalleDto | null> {
    return this.lectura.obtenerDetalle(registroId);
  }
}
