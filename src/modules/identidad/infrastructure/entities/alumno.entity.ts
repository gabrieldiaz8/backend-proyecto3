import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Entrenador } from './entrenador.entity';

@Entity({ name: 'alumno' })
export class Alumno {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 100 })
  apellido: string;

  @Column({ type: 'varchar', length: 8, unique: true })
  dni: string;

  @ManyToOne(() => Entrenador, (entrenador) => entrenador.alumnos, {
    nullable: false,
  })
  @JoinColumn({ name: 'entrenador_id' })
  entrenador: Entrenador;
}
