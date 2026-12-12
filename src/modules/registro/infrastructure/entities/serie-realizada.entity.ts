import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { RegistroEjercicioEntity } from './registro-ejercicio.entity';

@Entity({ name: 'serie_realizada' })
@Unique(['ejercicio', 'numero'])
export class SerieRealizadaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => RegistroEjercicioEntity, (ejercicio) => ejercicio.series, {
    nullable: false,
    orphanedRowAction: 'disable',
  })
  @JoinColumn({ name: 'registro_ejercicio_id' })
  ejercicio: Relation<RegistroEjercicioEntity>;

  @Column({ type: 'integer' })
  numero: number;

  // El dominio valida los decimales. Numeric sin precisión evita imponer un máximo.
  @Column({
    type: 'numeric',
    nullable: true,
    transformer: {
      to: (peso: number | null) => peso,
      from: (peso: string | number | null | undefined) =>
        peso == null ? peso : Number(peso),
    },
  })
  peso: number | null;

  @Column({ type: 'integer', nullable: true })
  repeticiones: number | null;
}
