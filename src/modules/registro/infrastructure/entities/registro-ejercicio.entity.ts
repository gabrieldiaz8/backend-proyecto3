import {
  Column,
  Entity,
  ForeignKey,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { PlanCopiado } from '../../domain/registro-ejercicio';
import { RegistroEntrenamientoEntity } from './registro-entrenamiento.entity';
import { SerieRealizadaEntity } from './serie-realizada.entity';

@Entity({ name: 'registro_ejercicio' })
@Unique(['registro', 'ejercicioRutinaId'])
export class RegistroEjercicioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(
    () => RegistroEntrenamientoEntity,
    (registro) => registro.ejercicios,
    {
      nullable: false,
      orphanedRowAction: 'disable',
    },
  )
  @JoinColumn({ name: 'registro_entrenamiento_id' })
  registro: Relation<RegistroEntrenamientoEntity>;

  @Column({ name: 'ejercicio_rutina_id', type: 'integer' })
  @ForeignKey('ejercicio_rutina', 'id', { onDelete: 'RESTRICT' })
  ejercicioRutinaId: number;

  @Column({ name: 'ejercicio_banco_id', type: 'integer' })
  @ForeignKey('ejercicio_banco', 'id', { onDelete: 'RESTRICT' })
  ejercicioBancoId: number;

  @Column({ type: 'text', nullable: true })
  observacion: string | null;

  @Column({ type: 'jsonb', nullable: true })
  plan: PlanCopiado | null;

  @OneToMany(() => SerieRealizadaEntity, (serie) => serie.ejercicio)
  series: SerieRealizadaEntity[];
}
