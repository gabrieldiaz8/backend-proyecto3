import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity({ name: 'ejercicio_banco' })
@Unique('UQ_ejercicio_banco_nombre', ['nombre'])
export class EjercicioBanco {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ name: 'grupo_muscular', type: 'varchar', length: 50 })
  grupoMuscular: string;
}
