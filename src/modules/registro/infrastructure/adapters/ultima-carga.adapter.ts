import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UltimaCargaDto } from '../../application/dto/abrir-registro.dto';
import { UltimaCargaPort } from '../../application/ports/ultima-carga.port';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';

interface FilaUltimaCarga {
  fecha: string;
  numero: number | string;
  peso: number | string | null;
  repeticiones: number | string | null;
}

@Injectable()
export class UltimaCargaAdapter implements UltimaCargaPort {
  constructor(
    @InjectRepository(RegistroEntrenamientoEntity)
    private readonly registros: Repository<RegistroEntrenamientoEntity>,
  ) {}

  async buscarAnterior(
    alumnoId: number,
    ejercicioBancoId: number,
    fecha: string,
  ): Promise<UltimaCargaDto | null> {
    const seriesConDatos = this.registros
      .createQueryBuilder('registro')
      .innerJoin('registro.ejercicios', 'ejercicio')
      .innerJoin('ejercicio.series', 'serie')
      .where('registro.alumnoId = :alumnoId', { alumnoId })
      .andWhere('ejercicio.ejercicioBancoId = :ejercicioBancoId', {
        ejercicioBancoId,
      })
      .andWhere('(serie.peso IS NOT NULL OR serie.repeticiones IS NOT NULL)');

    // US-15 ordena por fecha. Los IDs resuelven empates técnicos sin
    // representar el orden cronológico dentro de la fecha.
    const ejercicioAnterior = seriesConDatos
      .clone()
      .select('ejercicio.id')
      .andWhere('registro.fecha < :fecha')
      .orderBy('registro.fecha', 'DESC')
      .addOrderBy('registro.id', 'DESC')
      .addOrderBy('ejercicio.id', 'DESC')
      .limit(1);

    const filas = await seriesConDatos
      .select("to_char(registro.fecha, 'YYYY-MM-DD')", 'fecha')
      .addSelect('serie.numero', 'numero')
      .addSelect('serie.peso', 'peso')
      .addSelect('serie.repeticiones', 'repeticiones')
      .andWhere(`ejercicio.id = (${ejercicioAnterior.getQuery()})`, { fecha })
      .orderBy('serie.numero', 'ASC')
      .getRawMany<FilaUltimaCarga>();

    const [primera] = filas;
    if (!primera) {
      return null;
    }

    return {
      fecha: primera.fecha,
      series: filas.map(({ numero, peso, repeticiones }) => ({
        numero: Number(numero),
        peso: peso === null ? null : Number(peso),
        repeticiones: repeticiones === null ? null : Number(repeticiones),
      })),
    };
  }
}
