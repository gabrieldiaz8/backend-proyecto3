import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DiaEntrenamiento } from './dia-entrenamiento.entity';
import { SeriePlanificada } from './serie-planificada.entity';

@Entity({ name: 'ejercicio_rutina' })
export class EjercicioRutina {
  @PrimaryGeneratedColumn()
  id: number;

  // 'disable': guardar un día sin este ejercicio cargado no lo desvincula.
  @ManyToOne(() => DiaEntrenamiento, (dia) => dia.ejercicios, {
    nullable: false,
    orphanedRowAction: 'disable',
  })
  @JoinColumn({ name: 'dia_id' })
  dia: DiaEntrenamiento;

  // Referencia por id: EjercicioBanco pertenece a banco.
  @Column({ name: 'ejercicio_banco_id', type: 'integer' })
  ejercicioBancoId: number;

  @Column({ type: 'integer' })
  orden: number;

  @Column({ name: 'descanso_segundos', type: 'integer', nullable: true })
  descansoSegundos: number | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  indicaciones: string | null;

  @Column({ type: 'boolean', default: false })
  eliminado: boolean;

  @OneToMany(() => SeriePlanificada, (serie) => serie.ejercicio, {
    cascade: ['insert', 'update'],
  })
  series: SeriePlanificada[];
}
