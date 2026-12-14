import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../common/domain/domain.error';
import { esIdPersistente } from '../../../common/domain/id-persistente';
import {
  ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
  ERROR_VALIDACION_POR_DEFECTO,
} from '../../../common/domain/mensajes-error';
import { calcularPesoMaximoPorFecha } from '../../domain/progresion';
import type { ProgresionConsultaDto } from '../dto/progresion-consulta.dto';
import { EJERCICIOS_BANCO_PORT } from '../ports/ejercicios-banco.port';
import type { EjerciciosBancoPort } from '../ports/ejercicios-banco.port';
import { PESOS_REGISTRADOS_PORT } from '../ports/pesos-registrados.port';
import type { PesosRegistradosPort } from '../ports/pesos-registrados.port';
import type { UsuarioConsultante } from '../usuario-consultante.type';
import { ValidarAccesoAlumnoService } from './validar-acceso-alumno.service';

@Injectable()
export class ConsultarProgresionService {
  constructor(
    private readonly validarAcceso: ValidarAccesoAlumnoService,
    @Inject(PESOS_REGISTRADOS_PORT)
    private readonly pesosRegistrados: PesosRegistradosPort,
    @Inject(EJERCICIOS_BANCO_PORT)
    private readonly banco: EjerciciosBancoPort,
  ) {}

  async consultar(
    usuario: UsuarioConsultante,
    ejercicioBancoId: number,
    alumnoIdSolicitado?: number,
  ): Promise<ProgresionConsultaDto> {
    if (!esIdPersistente(ejercicioBancoId)) {
      throw new DomainError('VALIDACION', ERROR_VALIDACION_POR_DEFECTO);
    }

    const alumnoId = await this.validarAcceso.resolverAlumnoId(
      usuario,
      alumnoIdSolicitado,
    );
    const pesos = await this.pesosRegistrados.obtenerPesos(
      alumnoId,
      ejercicioBancoId,
    );
    const puntos = calcularPesoMaximoPorFecha(pesos);
    const ejercicios = await this.banco.buscarPorIds([ejercicioBancoId]);
    const ejercicio = ejercicios.find(({ id }) => id === ejercicioBancoId);

    if (!ejercicio && puntos.length === 0) {
      throw new DomainError(
        'NO_ENCONTRADO',
        ERROR_EJERCICIO_NO_EXISTE_EN_BANCO,
      );
    }

    return {
      ejercicio: { id: ejercicioBancoId, nombre: ejercicio?.nombre ?? null },
      puntos,
    };
  }
}
