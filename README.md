# Backend del Proyecto 3

MVP de entrenamiento físico desarrollado para el Proyecto 3 de Ingeniería y Calidad de Software y Programación Avanzada, de Ingeniería en Sistemas de Información de la Universidad Tecnológica Nacional, Facultad Regional Villa María.

El backend expone la API REST que conecta el trabajo del entrenador con el del alumno. Centraliza las reglas de planificación, el registro de lo realizado y las consultas de historial y progresión.

## Aplicación y repositorios

| Recurso | Enlace |
| --- | --- |
| Frontend desplegado | [Aplicación web](https://frontend-proyecto3.onrender.com) |
| Backend desplegado | [Servicio NestJS](https://backend-proyecto3-4mms.onrender.com) |
| Código del frontend | [frontend-proyecto3](https://github.com/gabrieldiaz8/frontend-proyecto3) |
| Código del backend | [backend-proyecto3](https://github.com/gabrieldiaz8/backend-proyecto3) |

## Funcionalidades

- **Identidad y acceso.** Inicio de sesión, alta de cuentas de alumnos previamente registrados, consulta de alumnos asignados y autorización por rol y pertenencia.
- **Banco de ejercicios.** Búsqueda por nombre y filtrado por grupo muscular.
- **Planificación.** Armado y edición de rutinas, días de entrenamiento y ejercicios. Configuración de series, repeticiones y RIR por semana, copia semanal, publicación y consulta de la rutina vigente.
- **Registro.** Apertura por día de entrenamiento y fecha, consulta de la última carga, guardado y corrección de pesos, repeticiones y observaciones. El registro conserva una copia del plan y distingue conflictos de escritura concurrente.
- **Seguimiento.** Consulta del historial, detalle y peso máximo por ejercicio y fecha. El alumno consulta sus datos y el entrenador los de sus alumnos asignados.

## Tecnologías y arquitectura

El backend usa Node.js, TypeScript, NestJS, TypeORM y PostgreSQL, con JWT para las sesiones y bcrypt para las contraseñas. Las pruebas usan Jest y Supertest. ESLint y Prettier verifican la calidad, Docker permite reproducir los entornos de PostgreSQL, Git y GitHub sostienen la revisión y Render aloja el servicio.

Es un **monolito modular** con principios de diseño guiado por el dominio (DDD). Los módulos funcionales son `identidad`, `banco`, `planificacion`, `registro` y `seguimiento`. `common` reúne configuración, reloj, validación de identificadores y manejo de errores HTTP. La colaboración entre módulos se apoya en servicios exportados y, cuando corresponde, en puertos del consumidor con adaptadores. La API usa `snake_case` y los contratos internos usan `camelCase`.

| Capa | Responsabilidad |
| --- | --- |
| `domain/` | Entidades de negocio, agregados, reglas y contratos de dominio. |
| `application/` | Casos de uso, servicios de consulta, puertos y DTO internos. |
| `infrastructure/` | Persistencia TypeORM, repositorios concretos, mapeo y adaptadores. |
| `presentation/` | Controladores, DTO HTTP y mecanismos de entrada y autorización. |

Las capas y subdivisiones aparecen según las necesidades de cada módulo. La [guía de organización](src/modules/README.md) incluye ejemplos.

```text
src/
├── app.module.ts
├── main.ts
├── modules/
│   ├── identidad/
│   ├── banco/
│   ├── planificacion/
│   ├── registro/
│   ├── seguimiento/
│   └── common/
└── seed/
test/
├── banco/
├── identidad/
├── planificacion/
├── registro/
├── seguimiento/
└── jest-e2e.json
```

## Requisitos e instalación

Usá **Node.js 22.14.0 y npm 10.9.2** para reproducir el entorno verificado. PostgreSQL 16 es la versión de referencia y la que comprueban las suites especiales de integración. Docker es una alternativa para ejecutarlo localmente.

```bash
git clone https://github.com/gabrieldiaz8/backend-proyecto3.git
cd backend-proyecto3
npm ci
cp .env.example .env
```

En PowerShell, el equivalente de la última línea es `Copy-Item .env.example .env`. Mantené `.env` fuera de Git.

## Configuración local

| Variable | Uso | Ejemplo local | Requerida |
| --- | --- | --- | --- |
| `PORT` | Puerto HTTP | `3000` | No, predeterminado 3000 |
| `FRONTEND_ORIGIN` | Origen único permitido por CORS | `http://localhost:5173` | Solo para acceso directo desde otro origen |
| `DB_HOST` | Host de PostgreSQL | `127.0.0.1` | Sí |
| `DB_PORT` | Puerto de PostgreSQL | `5432` | Sí |
| `DB_USER` | Usuario de la base | `proyecto3_dev` | Sí |
| `DB_PASSWORD` | Contraseña de ese usuario | `solo-local-dev` | Sí |
| `DB_NAME` | Base seleccionada | `proyecto3_dev` | Sí |
| `DB_SYNCHRONIZE` | Sincronización de entidades al iniciar | `false` | Sí, acepta `true` o `false` |
| `JWT_SECRET` | Clave de firma | `cambiar-por-clave-aleatoria-local` | Sí |
| `JWT_EXPIRES_IN` | Vigencia del token | `1h` | Sí |

### PostgreSQL y esquema

Podés crear una base de desarrollo dedicada con Docker. El ejemplo usa credenciales descartables y liga el puerto a la interfaz local.

```bash
docker run -d --name proyecto3-postgres-dev -p 127.0.0.1:5432:5432 -e POSTGRES_USER=proyecto3_dev -e POSTGRES_PASSWORD=solo-local-dev -e POSTGRES_DB=proyecto3_dev postgres:16-alpine
```

Si el puerto 5432 está ocupado, elegí otro puerto local y actualizá `DB_PORT`. Usá bases separadas para desarrollo, pruebas y producción.

El MVP usa las entidades de TypeORM para crear el esquema inicial y carece de migraciones versionadas. En una base local nueva, configurá temporalmente `DB_SYNCHRONIZE=true`, iniciá la aplicación y esperá a que termine el arranque. Después detenela, volvé a `false` y reiniciá. Los cambios estructurales posteriores requieren una aplicación explícita y coordinada. En Render se mantiene `DB_SYNCHRONIZE=false`.

### Semilla y arranque

Con el esquema creado, verificá el host, puerto y nombre de la base local en `.env`. Ejecutá `npm run seed` para cargar la cuenta del entrenador, los alumnos de demostración y el banco de ejercicios. La semilla deja las rutinas y los registros de entrenamiento para su creación desde la aplicación. Lee `.env` y rechaza la ejecución con `NODE_ENV=production`.

| Comando | Uso |
| --- | --- |
| `npm run start:dev` | Iniciar NestJS con recarga en desarrollo. |
| `npm run start` | Iniciar NestJS sin recarga automática. |
| `npm run build` | Compilar el proyecto. |
| `npm run start:prod` | Ejecutar el build existente. |

La API local está en `http://localhost:3000/api` con la configuración predeterminada.

## API REST

El ingreso se realiza con `POST /api/auth/login`. En las rutas protegidas, enviá el token con el encabezado `Authorization: Bearer <token>`. Usá JSON para los cuerpos de las solicitudes. El backend valida tanto el rol como el acceso al recurso.

| Área | Rutas principales |
| --- | --- |
| Identidad | `POST /api/cuentas`, `POST /api/auth/login`, `GET /api/alumnos` |
| Banco | `GET /api/ejercicios`, `GET /api/grupos-musculares` |
| Planificación | `/api/rutinas`, `/api/alumnos/:alumno_id/rutinas`, `GET /api/mi-rutina` |
| Registro | `GET /api/registros/abrir`, `PUT /api/registros` |
| Seguimiento | `GET /api/registros`, `GET /api/registros/:id`, `GET /api/progresion/ejercicios`, `GET /api/progresion` |

## Testing y calidad

| Comando | Uso |
| --- | --- |
| `npm test -- --runInBand` | Ejecutar las pruebas bajo `src/`. |
| `npm run test:watch` | Ejecutar Jest en modo interactivo. |
| `npm run test:cov -- --runInBand` | Obtener cobertura de la suite de `src/`. |
| `npm run test:e2e -- --runInBand --listTests` | Enumerar las suites E2E. |
| `npm run test:e2e -- --runInBand --runTestsByPath test/app.e2e-spec.ts` | Ejecutar la suite HTTP sin PostgreSQL. |
| `npx --no-install tsc --noEmit --incremental false -p tsconfig.json` | Comprobar tipos generales, incluidas las pruebas. |
| `npx --no-install tsc --noEmit --incremental false -p tsconfig.build.json` | Comprobar tipos de producción. |
| `npx --no-install eslint "{src,test}/**/*.ts"` | Revisar lint sin modificar archivos. |
| `npx --no-install prettier --check --end-of-line auto "src/**/*.ts" "test/**/*.ts"` | Revisar formato sin modificar archivos. |
| `npm run build` | Verificar el build de NestJS. |
| `npm audit --omit=dev` | Consultar avisos de dependencias de producción. |

`npm run lint` y `npm run format` aplican correcciones a los archivos.

### E2E con PostgreSQL aislado

Desde la raíz del backend, abrí una sesión de PowerShell dedicada. El ejemplo requiere Docker, el puerto **55432** libre y un contenedor nuevo llamado `proyecto3-postgres-test`. Si el nombre ya existe, elegí otro nombre para esta ejecución y reemplazalo en todos los pasos. Reservá el puerto 55432 para esta instancia, ya que Registro comprueba ese puerto exacto.

1. Creá el contenedor con un marcador único. Consultá el destino antes de preparar las bases.

   ```powershell
   $cluster = 'seguimiento_e51_' + [Guid]::NewGuid().ToString('N')
   $clave = [Guid]::NewGuid().ToString('N')
   docker run -d --name proyecto3-postgres-test -p 127.0.0.1:55432:5432 -e "POSTGRES_PASSWORD=$clave" -e POSTGRES_DB=proyecto3_test postgres:16-alpine -c "cluster_name=$cluster"
   docker port proyecto3-postgres-test 5432/tcp
   docker exec proyecto3-postgres-test pg_isready -h 127.0.0.1 -U postgres -d proyecto3_test
   docker exec proyecto3-postgres-test psql -U postgres -d proyecto3_test -Atc "SELECT current_database(), current_user, current_setting('server_version_num'), current_setting('cluster_name')"
   ```

   Continuá cuando el puerto publicado sea `127.0.0.1:55432`, la instancia acepte conexiones y la consulta confirme `proyecto3_test`, `postgres`, una versión 16 y el marcador recién generado.

2. Creá las bases descartables de Registro y Seguimiento y configurá las variables del proceso. Comprobá que cada comando de Docker termine correctamente.

   ```powershell
   docker exec proyecto3-postgres-test psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE ROLE registro_test LOGIN PASSWORD '$clave'" -c "CREATE DATABASE registro_p07_test OWNER registro_test" -c "CREATE ROLE seguimiento_e51_test LOGIN PASSWORD '$clave'" -c "CREATE DATABASE seguimiento_e51_test OWNER seguimiento_e51_test"

   $env:DB_HOST = '127.0.0.1'
   $env:DB_PORT = '55432'
   $env:DB_NAME = 'proyecto3_test'
   $env:DB_USER = 'postgres'
   $env:DB_PASSWORD = $clave
   $env:DB_SYNCHRONIZE = 'true'
   $env:JWT_SECRET = [Guid]::NewGuid().ToString('N')
   $env:JWT_EXPIRES_IN = '1h'

   $env:REGISTRO_TEST_ENABLED = 'true'
   $env:REGISTRO_TEST_HOST = '127.0.0.1'
   $env:REGISTRO_TEST_PORT = '55432'
   $env:REGISTRO_TEST_USER = 'registro_test'
   $env:REGISTRO_TEST_DB = 'registro_p07_test'
   $env:REGISTRO_TEST_PASSWORD = $clave

   $env:SEGUIMIENTO_TEST_ENABLED = 'true'
   $env:SEGUIMIENTO_TEST_PORT = '55432'
   $env:SEGUIMIENTO_TEST_PASSWORD = $clave
   $env:SEGUIMIENTO_TEST_CLUSTER = $cluster
   ```

3. Ejecutá primero las suites generales, incluida Registro. Después ejecutá por separado las tres suites que comparten el [helper de Seguimiento](test/seguimiento/seguimiento-postgres.app.ts). El helper exige PostgreSQL 16, la base y el usuario `seguimiento_e51_test`, el marcador del clúster, una clave de al menos 24 caracteres y un esquema público vacío. Verifica el destino antes de sincronizar. [Registro](test/registro/registro-postgres.e2e-spec.ts) usa un esquema propio temporal.

   ```powershell
   $aisladas = @(
     'test/planificacion/mi-rutina-postgres.e2e-spec.ts'
     'test/seguimiento/seguimiento-postgres.e2e-spec.ts'
     'test/seguimiento/seguimiento-registros-postgres.e2e-spec.ts'
   )
   $generales = @(Get-ChildItem test -Recurse -Filter '*e2e-spec.ts' |
     Where-Object { $_.Name -notin ($aisladas | Split-Path -Leaf) } |
     Select-Object -ExpandProperty FullName)
   npm run test:e2e -- --runInBand --runTestsByPath $generales
   if ($LASTEXITCODE -ne 0) { throw 'Fallaron las E2E generales' }

   for ($i = 0; $i -lt $aisladas.Count; $i++) {
     if ($i -gt 0) {
       docker exec proyecto3-postgres-test psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "ALTER DATABASE seguimiento_e51_test RENAME TO seguimiento_e51_resultado_$i" -c "CREATE DATABASE seguimiento_e51_test OWNER seguimiento_e51_test"
       if ($LASTEXITCODE -ne 0) { throw 'No se preparó una base de Seguimiento vacía' }
     }
     npm run test:e2e -- --runInBand --runTestsByPath $aisladas[$i]
     if ($LASTEXITCODE -ne 0) { throw "Falló $($aisladas[$i])" }
   }
   ```

   En el cierre se ejecutaron 17 suites y aprobaron 250 pruebas, sin omisiones. Al terminar, ejecutá `docker stop proyecto3-postgres-test` y cerrá la sesión de PowerShell para descartar sus variables. Para repetir el procedimiento completo, usá un contenedor nuevo con bases vacías.

## Render y limitaciones

El backend se publica como servicio web NestJS con PostgreSQL administrado. Configurá allí las variables de conexión y JWT, y usá `FRONTEND_ORIGIN=https://frontend-proyecto3.onrender.com` para permitir el origen del sitio estático. La preparación del esquema y la carga inicial se coordinan por separado del arranque del servicio.

El MVP cubre el circuito de entrenamiento. El alta de alumnos se prepara desde la semilla y el esquema carece de migraciones versionadas, por lo que las actualizaciones estructurales requieren coordinación. Al cierre se registraron tres avisos moderados en la cadena de dependencias de TypeORM.

## Equipo y flujo de trabajo

Imanol Barrionuevo Halavacs, Mateo Broilo, Gabriel Díaz, Tomás Gambino y Lorenzo González Meyer.

Cada integrante trabaja en su rama personal y abre un Pull Request hacia `develop` para revisión e integración. Las versiones estables destinadas al despliegue pasan de `develop` a `main` mediante un Pull Request acordado por el equipo.
