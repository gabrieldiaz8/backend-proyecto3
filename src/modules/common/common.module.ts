import { Module } from '@nestjs/common';
import { Reloj, RelojSistema } from './domain/reloj';

@Module({
  providers: [{ provide: Reloj, useClass: RelojSistema }],
  exports: [Reloj],
})
export class CommonModule {}
