import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Rutina } from './rutina.entity';

// Se crea al fijar el RIR de la semana. Borrar el RIR o descartar la semana
// (RN-33) deja la fila con NULL: nunca se borra.
@Entity({ name: 'semana_rutina' })
@Unique('UQ_semana_rutina_rutina_numero', ['rutina', 'numero'])
@Check('CHK_semana_rutina_rir', `"rir" IS NULL OR "rir" >= 0`)
export class SemanaRutina {
  @PrimaryGeneratedColumn()
  id: number;

  // 'disable': guardar una rutina sin sus semanas cargadas no las desvincula.
  @ManyToOne(() => Rutina, (rutina) => rutina.semanas, {
    nullable: false,
    orphanedRowAction: 'disable',
  })
  @JoinColumn({ name: 'rutina_id' })
  rutina: Rutina;

  @Column({ type: 'integer' })
  numero: number;

  @Column({ type: 'integer', nullable: true })
  rir: number | null;
}
