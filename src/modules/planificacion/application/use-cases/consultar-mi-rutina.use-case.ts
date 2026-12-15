import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { ERROR_VALIDACION_POR_DEFECTO } from '../../../common/domain/mensajes-error';
import { Reloj } from '../../../common/domain/reloj';
import { EjercicioBancoPort } from '../../domain/ejercicio-banco.port';
import { RutinaRepository } from '../../domain/rutina.repository';
import type { MiRutinaDto } from '../dto/mi-rutina.dto';
import { MiRutinaMapper } from '../mi-rutina.mapper';

@Injectable()
export class ConsultarMiRutinaUseCase {
  constructor(
    private readonly rutinaRepository: RutinaRepository,
    private readonly reloj: Reloj,
    private readonly ejercicioBanco: EjercicioBancoPort,
  ) {}

  async ejecutar(alumnoId: number): Promise<MiRutinaDto> {
    if (!Number.isSafeInteger(alumnoId) || alumnoId <= 0) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const hoy = this.reloj.hoy();
    const publicadas =
      await this.rutinaRepository.buscarPublicadasPorAlumno(alumnoId);
    const vigente = publicadas.find(
      (rutina) => rutina.situacion(hoy) === 'VIGENTE',
    );
    if (!vigente) return { rutina: null };

    const ids = [
      ...new Set(
        vigente.dias.flatMap((dia) =>
          dia.ejercicios.map(({ ejercicioBancoId }) => ejercicioBancoId),
        ),
      ),
    ];
    const banco =
      ids.length === 0 ? [] : await this.ejercicioBanco.buscarResumenes(ids);

    return MiRutinaMapper.aDto(vigente, hoy, banco);
  }
}
