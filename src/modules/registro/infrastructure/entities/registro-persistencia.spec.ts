import { DataSource } from 'typeorm';
import { EjercicioBanco } from '../../../banco/infrastructure/entities/ejercicio-banco.entity';
import { Alumno } from '../../../identidad/infrastructure/entities/alumno.entity';
import { Entrenador } from '../../../identidad/infrastructure/entities/entrenador.entity';
import { DiaEntrenamiento } from '../../../planificacion/infrastructure/entities/dia-entrenamiento.entity';
import { EjercicioRutina } from '../../../planificacion/infrastructure/entities/ejercicio-rutina.entity';
import { Rutina } from '../../../planificacion/infrastructure/entities/rutina.entity';
import { SemanaRutina } from '../../../planificacion/infrastructure/entities/semana-rutina.entity';
import { SeriePlanificada } from '../../../planificacion/infrastructure/entities/serie-planificada.entity';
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

  beforeAll(() => dataSource.cargarMetadatos());

  describe.each([
    {
      entidad: RegistroEntrenamientoEntity,
      tabla: 'registro_entrenamiento',
      referencias: [
        ['alumnoId', 'alumno_id', 'alumno'],
        ['diaId', 'dia_id', 'dia_entrenamiento'],
      ],
    },
    {
      entidad: RegistroEjercicioEntity,
      tabla: 'registro_ejercicio',
      referencias: [
        ['ejercicioRutinaId', 'ejercicio_rutina_id', 'ejercicio_rutina'],
        ['ejercicioBancoId', 'ejercicio_banco_id', 'ejercicio_banco'],
      ],
    },
  ])('$tabla', ({ entidad, tabla, referencias }) => {
    it.each(referencias)(
      'conserva %s como columna escalar %s con FK RESTRICT hacia %s.id',
      (propiedad, nombreColumna, destino) => {
        const metadata = dataSource.getMetadata(entidad);
        const columnas = metadata.columns.filter(
          ({ databaseName }) => databaseName === nombreColumna,
        );

        expect(metadata.tableName).toBe(tabla);
        expect(columnas).toHaveLength(1);
        const [columna] = columnas;
        expect(columna).toMatchObject({
          propertyName: propiedad,
          type: 'integer',
          isNullable: false,
        });
        expect(columna.relationMetadata).toBeUndefined();

        const claves = metadata.foreignKeys.filter(({ columns }) =>
          columns.includes(columna),
        );
        expect(claves).toHaveLength(1);
        const [clave] = claves;
        expect(clave.columnNames).toEqual([nombreColumna]);
        expect(clave.referencedEntityMetadata.tableName).toBe(destino);
        expect(clave.referencedColumnNames).toEqual(['id']);
        expect(clave.referencedColumns[0].isPrimary).toBe(true);
        expect(clave.onDelete).toBe('RESTRICT');
        expect(clave.onUpdate).toBe('NO ACTION');
      },
    );
  });

  it.each([
    [
      RegistroEjercicioEntity,
      'registro_entrenamiento_id',
      RegistroEntrenamientoEntity,
    ],
    [SerieRealizadaEntity, 'registro_ejercicio_id', RegistroEjercicioEntity],
  ])('conserva la FK interna de %p', (entidad, columna, destino) => {
    const { foreignKeys } = dataSource.getMetadata(entidad);
    const clave = foreignKeys.find(
      ({ columnNames }) =>
        columnNames.length === 1 && columnNames[0] === columna,
    );

    expect(clave?.referencedEntityMetadata.target).toBe(destino);
    expect(clave?.referencedColumnNames).toEqual(['id']);
    expect(clave?.columns[0].isNullable).toBe(false);
    expect(clave?.onDelete).toBe('NO ACTION');
  });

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
