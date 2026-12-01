# Estructura de los módulos

Los módulos de dominio (`identidad`, `banco`, `planificacion`, `registro` y
`seguimiento`) pueden organizar su código en estas capas:

- `domain/`: modelo y reglas del negocio; sin dependencias de NestJS ni TypeORM.
- `application/`: casos de uso y DTOs de aplicación.
- `infrastructure/`: persistencia, adaptadores TypeORM y mappers.
- `presentation/`: controladores HTTP y adaptación de entrada/salida.

`common/` contiene solo piezas transversales y no necesita esas capas. No hace
falta mantener archivos vacíos: al agregar el primer archivo a una carpeta,
eliminar su `.gitkeep`.
