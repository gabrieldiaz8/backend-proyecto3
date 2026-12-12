import {
  Check,
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { EstadoPublicacion } from '../../domain/rutina';
import { DiaEntrenamiento } from './dia-entrenamiento.entity';
import { SemanaRutina } from './semana-rutina.entity';

@Entity({ name: 'rutina' })
@Check(
  'CHK_rutina_estado_publicacion',
  `"estado_publicacion" IN ('BORRADOR', 'PUBLICADA')`,
)
export class Rutina {
  @PrimaryGeneratedColumn()
  id: number;

  // Referencia por id: Alumno pertenece a identidad.
  @Column({ name: 'alumno_id', type: 'integer' })
  alumnoId: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  descripcion: string | null;

  @Column({ name: 'fecha_inicio', type: 'date', nullable: true })
  fechaInicio: string | null;

  @Column({ name: 'fecha_inicio_fijada', type: 'boolean', default: false })
  fechaInicioFijada: boolean;

  @Column({ name: 'duracion_semanas', type: 'integer' })
  duracionSemanas: number;

  @Column({ name: 'estado_publicacion', type: 'varchar', length: 20 })
  estadoPublicacion: EstadoPublicacion;

  @OneToMany(() => DiaEntrenamiento, (dia) => dia.rutina, {
    cascade: ['insert', 'update'],
  })
  dias: DiaEntrenamiento[];

  @OneToMany(() => SemanaRutina, (semana) => semana.rutina, {
    cascade: ['insert', 'update'],
  })
  semanas: SemanaRutina[];
}
