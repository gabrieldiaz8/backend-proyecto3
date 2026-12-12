import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Alumno } from './alumno.entity';
import { Entrenador } from './entrenador.entity';

export const ROLES_CUENTA = ['ENTRENADOR', 'ALUMNO'] as const;
export type RolCuenta = (typeof ROLES_CUENTA)[number];

@Entity({ name: 'cuenta' })
@Unique('UQ_cuenta_correo', ['correo'])
@Unique('UQ_cuenta_alumno', ['alumno'])
@Check('CHK_cuenta_rol', `"rol" IN ('ENTRENADOR', 'ALUMNO')`)
@Check(
  'CHK_cuenta_vinculo',
  `("entrenador_id" IS NOT NULL AND "alumno_id" IS NULL) OR ("entrenador_id" IS NULL AND "alumno_id" IS NOT NULL)`,
)
export class Cuenta {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 254 })
  correo: string;

  @Column({ name: 'contrasena_hash', type: 'varchar', length: 255 })
  contrasenaHash: string;

  @Column({ type: 'varchar', length: 20 })
  rol: RolCuenta;

  @ManyToOne(() => Entrenador, { nullable: true })
  @JoinColumn({ name: 'entrenador_id' })
  entrenador: Entrenador | null;

  @OneToOne(() => Alumno, { nullable: true })
  @JoinColumn({ name: 'alumno_id' })
  alumno: Alumno | null;
}
