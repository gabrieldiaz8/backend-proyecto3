import { Injectable } from '@nestjs/common';
import { EjercicioBanco } from '../domain/ejercicio-banco';
import {
  CriteriosEjercicioBanco,
  EjercicioBancoRepository,
} from '../domain/ejercicio-banco.repository';
import { EjercicioBancoResponseDto } from './dto/ejercicio-banco-response.dto';

@Injectable()
export class EjercicioBancoQueryService {
  constructor(
    private readonly ejercicioBancoRepository: EjercicioBancoRepository,
  ) {}

  async buscar(
    criterios: CriteriosEjercicioBanco,
  ): Promise<EjercicioBancoResponseDto[]> {
    const ejercicios = await this.ejercicioBancoRepository.buscar(criterios);
    return ejercicios.map((ejercicio) => this.aDto(ejercicio));
  }

  listarGruposMusculares(): Promise<string[]> {
    return this.ejercicioBancoRepository.listarGruposMusculares();
  }

  obtenerPorIds(ids: number[]): Promise<EjercicioBanco[]> {
    return this.ejercicioBancoRepository.obtenerPorIds(ids);
  }

  private aDto(ejercicio: EjercicioBanco): EjercicioBancoResponseDto {
    return {
      id: ejercicio.id,
      nombre: ejercicio.nombre,
      grupo_muscular: ejercicio.grupoMuscular,
    };
  }
}
