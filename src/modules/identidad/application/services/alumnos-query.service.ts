import { Injectable } from '@nestjs/common';
import { AlumnoResumen } from '../../domain/alumno';
import { AlumnoRepository } from '../../domain/alumno.repository';
import { AlumnoResponseDto } from '../dto/alumno-response.dto';

@Injectable()
export class AlumnosQueryService {
  constructor(private readonly alumnoRepository: AlumnoRepository) {}

  async listar(entrenadorId: number): Promise<AlumnoResponseDto[]> {
    const alumnos =
      await this.alumnoRepository.listarPorEntrenador(entrenadorId);

    return alumnos.map((alumno) => this.aDto(alumno));
  }

  private aDto(alumno: AlumnoResumen): AlumnoResponseDto {
    return {
      id: alumno.id,
      nombre: alumno.nombre,
      apellido: alumno.apellido,
    };
  }
}
