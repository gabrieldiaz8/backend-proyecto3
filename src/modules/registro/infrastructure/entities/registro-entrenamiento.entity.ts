import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { RegistroEjercicioEntity } from './registro-ejercicio.entity';

@Entity({ name: 'registro_entrenamiento' })
@Unique(['alumnoId', 'diaId', 'fecha'])
export class RegistroEntrenamientoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', default: 1 })
  version: number;

  @Column({ name: 'alumno_id', type: 'integer' })
  alumnoId: number;

  @Column({ name: 'dia_id', type: 'integer' })
  diaId: number;

  @Column({ type: 'date' })
  fecha: string;

  @Column({ name: 'observacion_general', type: 'text', nullable: true })
  observacionGeneral: string | null;

  @OneToMany(() => RegistroEjercicioEntity, (ejercicio) => ejercicio.registro)
  ejercicios: RegistroEjercicioEntity[];
}
