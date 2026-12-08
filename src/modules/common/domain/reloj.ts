import { Injectable } from '@nestjs/common';

export abstract class Reloj {
  abstract hoy(): string;
}

@Injectable()
export class RelojSistema extends Reloj {
  hoy(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Cordoba',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
}

export class RelojFijo extends Reloj {
  constructor(private readonly fecha: string) {
    super();
  }

  hoy(): string {
    return this.fecha;
  }
}
