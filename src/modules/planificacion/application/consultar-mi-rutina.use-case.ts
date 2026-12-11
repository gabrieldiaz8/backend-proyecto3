import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../common/domain/mensajes-error';
import { Reloj } from '../../common/domain/reloj';
import { RutinaRepository } from '../domain/rutina.repository';
import type { RutinaGuardada } from '../domain/rutina.repository';

@Injectable()
export class ConsultarMiRutinaUseCase {
  constructor(
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(alumnoId: number): Promise<RutinaGuardada | null> {
    if (!Number.isSafeInteger(alumnoId) || alumnoId <= 0) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const hoy = this.reloj.hoy();
    const publicadas =
      await this.rutinaRepository.buscarPublicadasPorAlumno(alumnoId);
    return (
      publicadas.find((rutina) => rutina.situacion(hoy) === 'VIGENTE') ?? null
    );
  }
}
