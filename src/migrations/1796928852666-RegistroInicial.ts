import { MigrationInterface, QueryRunner } from "typeorm";

export class RegistroInicial1796928852666 implements MigrationInterface {
    name = 'RegistroInicial1796928852666'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "registro_entrenamiento" (
                "id" SERIAL NOT NULL,
                "version" integer NOT NULL DEFAULT '1',
                "alumno_id" integer NOT NULL,
                "dia_id" integer NOT NULL,
                "fecha" date NOT NULL,
                "observacion_general" text,
                CONSTRAINT "UQ_4e32fa462d1c1d3eb464a710796" UNIQUE ("alumno_id", "dia_id", "fecha"),
                CONSTRAINT "PK_83a468a3e36ca3a4fd553c144fb" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "serie_realizada" (
                "id" SERIAL NOT NULL,
                "numero" integer NOT NULL,
                "peso" numeric,
                "repeticiones" integer,
                "registro_ejercicio_id" integer NOT NULL,
                CONSTRAINT "UQ_707aba66fcc31f2fe694510ed18" UNIQUE ("registro_ejercicio_id", "numero"),
                CONSTRAINT "PK_a9e76c61f3a0de2057569721d8c" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "registro_ejercicio" (
                "id" SERIAL NOT NULL,
                "ejercicio_rutina_id" integer NOT NULL,
                "ejercicio_banco_id" integer NOT NULL,
                "observacion" text,
                "plan" jsonb,
                "registro_entrenamiento_id" integer NOT NULL,
                CONSTRAINT "UQ_c738af74827ed2233ab60c02650" UNIQUE (
                    "registro_entrenamiento_id",
                    "ejercicio_rutina_id"
                ),
                CONSTRAINT "PK_cb80094c593808f50ccfbb72847" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_entrenamiento"
            ADD CONSTRAINT "FK_e88bf6e62ae761b3267f4fa7c88" FOREIGN KEY ("alumno_id") REFERENCES "alumno"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_entrenamiento"
            ADD CONSTRAINT "FK_329bca7cef517774fdeca0bf820" FOREIGN KEY ("dia_id") REFERENCES "dia_entrenamiento"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "serie_realizada"
            ADD CONSTRAINT "FK_1333d9b59e4d58df75b0c7669cd" FOREIGN KEY ("registro_ejercicio_id") REFERENCES "registro_ejercicio"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio"
            ADD CONSTRAINT "FK_abda90f46e1e8dc587b2fdc4035" FOREIGN KEY ("registro_entrenamiento_id") REFERENCES "registro_entrenamiento"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio"
            ADD CONSTRAINT "FK_76064b278011318977c10d91eb7" FOREIGN KEY ("ejercicio_rutina_id") REFERENCES "ejercicio_rutina"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio"
            ADD CONSTRAINT "FK_67bb296c27dc2967758b007b806" FOREIGN KEY ("ejercicio_banco_id") REFERENCES "ejercicio_banco"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio" DROP CONSTRAINT "FK_67bb296c27dc2967758b007b806"
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio" DROP CONSTRAINT "FK_76064b278011318977c10d91eb7"
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_ejercicio" DROP CONSTRAINT "FK_abda90f46e1e8dc587b2fdc4035"
        `);
        await queryRunner.query(`
            ALTER TABLE "serie_realizada" DROP CONSTRAINT "FK_1333d9b59e4d58df75b0c7669cd"
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_entrenamiento" DROP CONSTRAINT "FK_329bca7cef517774fdeca0bf820"
        `);
        await queryRunner.query(`
            ALTER TABLE "registro_entrenamiento" DROP CONSTRAINT "FK_e88bf6e62ae761b3267f4fa7c88"
        `);
        await queryRunner.query(`
            DROP TABLE "registro_ejercicio"
        `);
        await queryRunner.query(`
            DROP TABLE "serie_realizada"
        `);
        await queryRunner.query(`
            DROP TABLE "registro_entrenamiento"
        `);
    }

}
