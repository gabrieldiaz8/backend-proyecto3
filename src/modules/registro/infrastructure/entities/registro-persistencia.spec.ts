import { DataSource } from 'typeorm';
import { RegistroEjercicioEntity } from './registro-ejercicio.entity';
import { RegistroEntrenamientoEntity } from './registro-entrenamiento.entity';
import { SerieRealizadaEntity } from './serie-realizada.entity';

class DataSourceDePrueba extends DataSource {
  cargarMetadatos(): Promise<void> {
    return this.buildMetadatas();
  }
}

describe('Entidades TypeORM de Registro', () => {
  const dataSource = new DataSourceDePrueba({
    type: 'postgres',
    entities: [
      RegistroEntrenamientoEntity,
      RegistroEjercicioEntity,
      SerieRealizadaEntity,
    ],
  });

  beforeAll(() => dataSource.cargarMetadatos());

  it.each([
    [72.35, '72.35'],
    [0, '0.00'],
    [null, null],
  ])('conserva el peso %s al escribir y leer', (peso, valorPostgres) => {
    const columna = dataSource
      .getMetadata(SerieRealizadaEntity)
      .columns.find(({ propertyName }) => propertyName === 'peso')!;

    expect(dataSource.driver.preparePersistentValue(peso, columna)).toBe(peso);
    expect(dataSource.driver.prepareHydratedValue(valorPostgres, columna)).toBe(
      peso,
    );
  });

  it('recupera la fecha como string calendario', () => {
    const columna = dataSource
      .getMetadata(RegistroEntrenamientoEntity)
      .columns.find(({ propertyName }) => propertyName === 'fecha')!;

    expect(columna.type).toBe('date');
    expect(
      dataSource.driver.prepareHydratedValue(new Date(2026, 10, 20), columna),
    ).toBe('2026-11-20');
  });

  it('distingue un plan copiado con RIR nulo de un plan ausente', () => {
    const columna = dataSource
      .getMetadata(RegistroEjercicioEntity)
      .columns.find(({ propertyName }) => propertyName === 'plan')!;
    const plan = {
      semana: 3,
      rir: null,
      series: [{ numero: 1, repeticiones: 10 }],
    };

    expect(columna.type).toBe('jsonb');
    expect(columna.isNullable).toBe(true);
    expect(dataSource.driver.preparePersistentValue(null, columna)).toBeNull();
    expect(dataSource.driver.prepareHydratedValue(null, columna)).toBeNull();
    expect(dataSource.driver.preparePersistentValue(plan, columna)).toBe(
      JSON.stringify(plan),
    );
    expect(dataSource.driver.prepareHydratedValue(plan, columna)).toEqual(plan);
  });

  it.each([
    [RegistroEntrenamientoEntity, ['alumno_id', 'dia_id', 'fecha']],
    [
      RegistroEjercicioEntity,
      ['registro_entrenamiento_id', 'ejercicio_rutina_id'],
    ],
    [SerieRealizadaEntity, ['registro_ejercicio_id', 'numero']],
  ])('define la unicidad de %p', (entidad, columnas) => {
    const { uniques } = dataSource.getMetadata(entidad);

    expect(
      uniques.map((unique) =>
        unique.columns.map((columna) => columna.databaseName),
      ),
    ).toContainEqual(columnas);
  });
});
