import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { EjercicioRutina } from './ejercicio-rutina.entity';
import { Rutina } from './rutina.entity';

@Entity({ name: 'dia_entrenamiento' })
export class DiaEntrenamiento {
  @PrimaryGeneratedColumn()
  id: number;

  // 'disable': guardar una rutina sin este día cargado no lo desvincula.
  @ManyToOne(() => Rutina, (rutina) => rutina.dias, {
    nullable: false,
    orphanedRowAction: 'disable',
  })
  @JoinColumn({ name: 'rutina_id' })
  rutina: Rutina;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'integer' })
  orden: number;

  @Column({ type: 'boolean', default: false })
  eliminado: boolean;

  @OneToMany(() => EjercicioRutina, (ejercicio) => ejercicio.dia, {
    cascade: ['insert', 'update'],
  })
  ejercicios: EjercicioRutina[];
}
