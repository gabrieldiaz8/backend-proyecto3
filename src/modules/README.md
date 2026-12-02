# Estructura de los módulos

Esta es la estructura inicial acordada para el backend:

    src/
    ├─ migrations/
    ├─ modules/
    │  ├─ common/
    │  ├─ identidad/
    │  ├─ banco/
    │  ├─ planificacion/
    │  ├─ registro/
    │  └─ seguimiento/
    ├─ app.module.ts
    └─ main.ts

Los módulos de dominio (identidad, banco, planificacion, registro y
seguimiento) pueden organizar su código en estas capas:

- domain/: modelo y reglas del negocio; sin dependencias de NestJS ni TypeORM.
- application/: casos de uso y DTOs de aplicación.
- infrastructure/: persistencia, adaptadores TypeORM y mappers.
- presentation/: controladores HTTP y adaptación de entrada/salida.

Ejemplo de un módulo con sus capas:

    planificacion/
    ├─ domain/
    ├─ application/
    ├─ infrastructure/
    ├─ presentation/
    └─ planificacion.module.ts

## Convención de nombres

- Carpetas y archivos: kebab-case. Las capas conservan los nombres domain,
  application, infrastructure y presentation.
- Usar términos del dominio en español para módulos, archivos y conceptos:
  rutina, alumno, publicar-rutina.
- Agregar un sufijo que indique el propósito del archivo:
  publicar-rutina.use-case.ts, rutina.controller.ts,
  crear-rutina.dto.ts, rutina.mapper.ts.
- Clases, interfaces y tipos: PascalCase, por ejemplo
  PublicarRutinaUseCase y RutinaRepository.
- Variables y métodos: camelCase, por ejemplo fechaInicio y
  publicarRutina().
- Separar el modelo del negocio (rutina.ts) de la entidad TypeORM
  (rutina.entity.ts).

common/ contiene solo piezas transversales y no necesita esas capas. No hace
falta mantener archivos vacíos: al agregar el primer archivo a una carpeta,
eliminar su .gitkeep.

La estructura es una guía compartida, no obliga a crear componentes que una
historia no necesite. El README está junto al código en src/modules/README.md
para que sea fácil de encontrar al trabajar en el backend.
