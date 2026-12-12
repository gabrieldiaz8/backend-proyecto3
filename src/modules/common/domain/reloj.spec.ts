import { RelojFijo, RelojSistema } from './reloj';

describe('RelojSistema', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('devuelve la fecha de Córdoba aunque en UTC ya sea el día siguiente', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T02:30:00Z'));

    const reloj = new RelojSistema();

    expect(reloj.hoy()).toBe('2026-12-05');
  });

  it('devuelve una fecha calendario sin hora', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-15T15:45:30.123Z'));

    const reloj = new RelojSistema();

    expect(reloj.hoy()).toBe('2026-06-15');
    expect(reloj.hoy()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('RelojFijo', () => {
  it('devuelve siempre la fecha configurada', () => {
    const reloj = new RelojFijo('2026-12-05');

    expect(reloj.hoy()).toBe('2026-12-05');
    expect(reloj.hoy()).toBe('2026-12-05');
  });
});
