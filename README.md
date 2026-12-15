# Backend — Proyecto 3

API para planificar rutinas, registrar entrenamientos y consultar historial y progresión. Los entrenadores gestionan los entrenamientos de sus alumnos. Los alumnos consultan su rutina vigente y registran lo realizado.

El backend usa NestJS, TypeScript, TypeORM y PostgreSQL. Las pruebas usan Jest y Supertest.

## Desarrollo

Para reproducir el entorno verificado, usá Node.js 22.14.0 y npm. TypeORM se ejecuta contra una instancia PostgreSQL 16 en las pruebas de integración del proyecto.

```bash
npm ci
```

Copiá `.env.example` a `.env` y completá las variables para tu entorno local. En PowerShell, podés usar `Copy-Item .env.example .env`.

| Variable | Uso |
|---|---|
| `PORT` | Puerto de la API. El valor por defecto es 3000. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión local a PostgreSQL. |
| `DB_SYNCHRONIZE` | Controla la sincronización del esquema de la conexión de NestJS. Los valores válidos son `true` y `false`. |
| `FRONTEND_ORIGIN` | Origen del frontend permitido por CORS. Si se omite, la aplicación no habilita CORS. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Firma y vigencia de los tokens. Usá una clave local fuera de Git. |

`npm run start:dev` inicia el servidor con recarga. Las rutas de la API usan el prefijo `/api`.

## Scripts y verificaciones

| Comando | Uso |
|---|---|
| `npm run start` | Iniciar NestJS. |
| `npm run build` | Compilar el backend. |
| `npm run start:prod` | Ejecutar el build existente. |
| `npm test -- --runInBand` | Ejecutar las suites bajo `src/`. |
| `npm run test:cov -- --runInBand` | Ejecutar las suites bajo `src/` con cobertura. |
| `npm run test:e2e -- --runInBand --listTests` | Enumerar las suites E2E. |
| `npm run test:e2e -- --runInBand --runTestsByPath test/app.e2e-spec.ts` | Ejecutar la suite HTTP que funciona sin PostgreSQL. |
| `npm run lint` y `npm run format` | Aplicar correcciones de lint y formato a los archivos. |

Para revisar el código sin escribir cambios, usá `npx --no-install eslint "{src,test}/**/*.ts"` y `npx --no-install prettier --check --end-of-line auto "src/**/*.ts" "test/**/*.ts"`.

Las demás E2E requieren PostgreSQL aislado y datos sintéticos. Las suites con configuración de aplicación toman `DB_*` y `JWT_*` del entorno de prueba. Las suites específicas de Registro y Seguimiento se habilitan con `REGISTRO_TEST_ENABLED` y `SEGUIMIENTO_TEST_ENABLED`, respectivamente, y verifican que la conexión tenga las características de su entorno descartable. Consultá [la suite de Registro](test/registro/registro-postgres.e2e-spec.ts) y [el helper de Seguimiento](test/seguimiento/seguimiento-postgres.app.ts) para los requisitos exactos. Las tres suites que usan el helper de Seguimiento necesitan una base vacía por ejecución. Usá una base de pruebas dedicada para todas las E2E.

## Estructura

- `src/modules/` contiene Identidad, Banco, Planificación, Registro, Seguimiento y el módulo transversal common.
- `src/seed/` contiene las semillas de desarrollo.
- `test/` contiene las suites E2E agrupadas por dominio. Las pruebas de unidades y módulos viven junto a su código en `src/`.

Consultá la [guía de módulos](src/modules/README.md) para las convenciones de organización y nombres.
