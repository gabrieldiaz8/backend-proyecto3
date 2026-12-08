import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Alumno } from './alumno.entity';

@Entity({ name: 'entrenador' })
export class Entrenador {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 100 })
  apellido: string;

  @OneToMany(() => Alumno, (alumno) => alumno.entrenador)
  alumnos: Alumno[];
}
