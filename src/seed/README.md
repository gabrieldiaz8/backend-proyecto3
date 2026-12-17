# Datos de demostración

`npm run seed` carga identidad y banco. `npm run seed:demo` agrega planes y registros de ejemplo usando la conexión de `.env`.

Los alumnos del listado de identidad reciben una cuenta si todavía no tienen una. Los correos de demostración usan el dominio reservado `demo.test`. Las cuentas existentes conservan sus contraseñas. La contraseña para cuentas nuevas se toma de `SEED_DEMO_PASSWORD`. En producción es obligatoria y debe tener al menos 12 caracteres.

La planificación incluye bloques finalizados y vigentes, algunos futuros y borradores. Las fechas se calculan según el calendario de Córdoba al crear los datos. Los registros conservan una copia del plan semanal y muestran variaciones de carga. Se omite la planificación de alumnos que ya tienen una rutina publicada o marcada como `[Demo]`. La carga no reemplaza registros ni actualiza fechas de ejemplos previos al volver a ejecutarse.

## Render

Preparar `.env.render` localmente con la conexión externa de PostgreSQL, `DB_SSL=true`, `DB_SYNCHRONIZE=false`, `NODE_ENV=production`, `SEED_ALLOW_PRODUCTION=true` y una `SEED_DEMO_PASSWORD` segura. El host debe contener únicamente el nombre del servidor. Mantener el archivo fuera de Git.

Con el esquema ya creado y una copia de seguridad disponible, ejecutar desde el backend:

```bash
npm run seed:render
```

La operación se realiza en una transacción. Evitar ejecuciones simultáneas. Las credenciales de demostración permiten acceder a los datos de los alumnos creados. Restringir su difusión y deshabilitar o retirar las cuentas de demostración al finalizar la presentación si el sistema seguirá expuesto.

