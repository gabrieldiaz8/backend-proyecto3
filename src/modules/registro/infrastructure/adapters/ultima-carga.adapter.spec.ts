import { DataSource } from 'typeorm';
import { EjercicioBanco } from '../../../banco/infrastructure/entities/ejercicio-banco.entity';
import { Alumno } from '../../../identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../../identidad/infrastructure/entities/entrenador.entity';
import { DiaEntrenamiento } from '../../../planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../../../planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../../../planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../../../planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../../../planificacion/infrastructure/entities/serie-planificada.entity';
import { RegistroEjercicioEntity } from '../entities/registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from '../entities/registro-entrenamiento.entity';
import { SerieRealizadaEntity } from '../entities/serie-realizada.entity';
import { UltimaCargaAdapter } from './ultima-carga.adapter';

class DataSourceDePrueba extends DataSource {
  cargarMetadatos(): Promise<void> {
    return this.buildMetadatas();
  }
}

describe(UltimaCargaAdapter.name, () => {
  const dataSource = new DataSourceDePrueba({
    type: 'postgres',
    entities: [
      RegistroEntrenamientoEntity,
      RegistroEjercicioEntity,
      SerieRealizadaEntity,
      Alumno,
      Entrenador,
      DiaEntrenamiento,
      EjercicioRutina,
      Rutina,
      SemanaRutina,
      SeriePlanificada,
      EjercicioBanco,
    ],
  });
  const runner = dataSource.createQueryRunner();
  const ejecutarSql = jest.spyOn(runner, 'query');
  const adaptador = new UltimaCargaAdapter(
    dataSource
      .createEntityManager(runner)
      .getRepository(RegistroEntrenamientoEntity),
  );
  const alumnoId = 101;
  const ejercicioBancoId = 112;
  const fecha = '2026-12-12';

  beforeAll(() => dataSource.cargarMetadatos());
  beforeEach(() => ejecutarSql.mockReset().mockResolvedValue({ records: [] }));

  it('selecciona un solo ejercicio con datos y ordena los candidatos por fecha e IDs', async () => {
    await adaptador.buscarAnterior(alumnoId, ejercicioBancoId, fecha);

    expect(ejecutarSql).toHaveBeenCalledTimes(1);
    const [sql, parametros] = ejecutarSql.mock.calls[0];
    expect(parametros).toEqual([alumnoId, ejercicioBancoId, fecha]);

    const [seleccionSeries, seleccionEjercicio] = sql.split(
      '"ejercicio"."id" = (',
    );
    expect(seleccionEjercicio).toMatch(
      /^SELECT "ejercicio"\."id" AS "ejercicio_id" FROM /,
    );
    expect(seleccionEjercicio).toContain(
      '"registro"."fecha" < $3 ORDER BY "registro"."fecha" DESC, "registro"."id" DESC, "ejercicio_id" DESC LIMIT 1)',
    );
    expect(seleccionEjercicio).toMatch(/ORDER BY "serie"\."numero" ASC$/);

    for (const consulta of [seleccionSeries, seleccionEjercicio]) {
      expect(consulta).toContain('INNER JOIN "registro_ejercicio"');
      expect(consulta).toContain('INNER JOIN "serie_realizada"');
      expect(consulta).toContain('"registro"."alumno_id" = $1');
      expect(consulta).toContain('"ejercicio"."ejercicio_banco_id" = $2');
      expect(consulta).toContain(
        '("serie"."peso" IS NOT NULL OR "serie"."repeticiones" IS NOT NULL)',
      );
      expect(consulta).not.toMatch(
        /dia_id|rutina_id|eliminado|observacion|plan/,
      );
    }
    expect(seleccionSeries).toContain(
      `to_char("registro"."fecha", 'YYYY-MM-DD')`,
    );
  });

  it('devuelve null cuando la consulta no encuentra un antecedente válido', async () => {
    await expect(
      adaptador.buscarAnterior(alumnoId, ejercicioBancoId, fecha),
    ).resolves.toBeNull();
  });

  it('proyecta las series del antecedente con números originales, cero, decimales y campos nulos', async () => {
    const fechaAnterior = '2026-12-08';
    ejecutarSql.mockResolvedValue({
      records: [
        {
          fecha: fechaAnterior,
          numero: '2',
          peso: '0.00',
          repeticiones: null,
        },
        {
          fecha: fechaAnterior,
          numero: 4,
          peso: null,
          repeticiones: '8',
        },
        {
          fecha: fechaAnterior,
          numero: 5,
          peso: '72.35',
          repeticiones: 10,
        },
      ],
    });

    await expect(
      adaptador.buscarAnterior(alumnoId, ejercicioBancoId, fecha),
    ).resolves.toEqual({
      fecha: fechaAnterior,
      series: [
        { numero: 2, peso: 0, repeticiones: null },
        { numero: 4, peso: null, repeticiones: 8 },
        { numero: 5, peso: 72.35, repeticiones: 10 },
      ],
    });
  });

  it('limita las series al ID elegido, incluso si otros ejercicios tienen la misma fecha', async () => {
    ejecutarSql.mockResolvedValue({
      records: [
        {
          fecha: '2026-12-08',
          numero: 2,
          peso: null,
          repeticiones: 10,
        },
      ],
    });

    await expect(
      adaptador.buscarAnterior(alumnoId, ejercicioBancoId, fecha),
    ).resolves.toEqual({
      fecha: '2026-12-08',
      series: [{ numero: 2, peso: null, repeticiones: 10 }],
    });
    const [sql] = ejecutarSql.mock.calls[0];
    expect(sql).toMatch(
      /AND "ejercicio"\."id" = \(SELECT .* LIMIT 1\) ORDER BY "serie"\."numero" ASC$/,
    );
  });
});
