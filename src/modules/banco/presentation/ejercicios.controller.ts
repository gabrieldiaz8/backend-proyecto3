import { Controller, Get, Query } from '@nestjs/common';
import { EjercicioBancoQueryService } from '../application/ejercicio-banco-query.service';
import type { EjercicioBancoResponseDto } from '../application/dto/ejercicio-banco-response.dto';
import {
  BuscarEjerciciosQueryFactory,
  type EntradaBuscarEjercicios,
} from '../application/queries/buscar-ejercicios-query.factory';
// Deuda técnica: Roles debería vivir en common, no en identidad/presentation.
import { Roles } from '../../identidad/presentation/decorators/roles.decorator';

@Controller()
@Roles('ENTRENADOR')
export class EjerciciosController {
  constructor(
    private readonly ejercicioBancoQueryService: EjercicioBancoQueryService,
  ) {}

  @Get('ejercicios')
  buscar(
    @Query() consulta: EntradaBuscarEjercicios,
  ): Promise<EjercicioBancoResponseDto[]> {
    const criterios = BuscarEjerciciosQueryFactory.crear(consulta);
    return this.ejercicioBancoQueryService.buscar(criterios);
  }

  @Get('grupos-musculares')
  listarGruposMusculares(): Promise<string[]> {
    return this.ejercicioBancoQueryService.listarGruposMusculares();
  }
}
