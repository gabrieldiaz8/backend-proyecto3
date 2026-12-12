import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { EjercicioRutina } from './ejercicio-rutina.entity';

@Entity({ name: 'serie_planificada' })
@Unique('UQ_serie_planificada_ejercicio_semana_numero', [
  'ejercicio',
  'semana',
  'numero',
])
@Check(
  'CHK_serie_planificada_repeticiones',
  `"repeticiones" BETWEEN 1 AND 1000`,
)
export class SeriePlanificada {
  @PrimaryGeneratedColumn()
  id: number;

  // 'delete': las series no tienen borrado lógico; al reemplazarlas, las que
  // sobran se borran de verdad.
  @ManyToOne(() => EjercicioRutina, (ejercicio) => ejercicio.series, {
    nullable: false,
    orphanedRowAction: 'delete',
  })
  @JoinColumn({ name: 'ejercicio_rutina_id' })
  ejercicio: EjercicioRutina;

  @Column({ type: 'integer' })
  semana: number;

  @Column({ type: 'integer' })
  numero: number;

  @Column({ type: 'integer' })
  repeticiones: number;
}
