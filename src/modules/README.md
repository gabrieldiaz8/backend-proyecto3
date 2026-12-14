# Estructura de los módulos

```text
src/
├── modules/
│   ├── identidad/
│   ├── banco/
│   ├── planificacion/
│   ├── registro/
│   ├── seguimiento/
│   └── common/
├── seed/
├── app.module.ts
└── main.ts
```

Cada módulo funcional mantiene su archivo `*.module.ts` en la raíz. Planificación reúne el armado, la edición, la publicación y la vigencia de las rutinas.

| Capa | Responsabilidad |
|---|---|
| `domain/` | Agregados, entidades, reglas de negocio y sus contratos. Es independiente de NestJS y de TypeORM. |
| `application/` | Casos de uso, servicios de consulta, puertos y DTOs internos. |
| `infrastructure/` | Entidades de persistencia, repositorios concretos, mappers, servicios y adaptadores. |
| `presentation/` | Controladores, DTOs HTTP, guards, decoradores y auxiliares de entrada. |

Las subdivisiones aparecen donde tienen archivos relacionados. Planificación usa [`application/use-cases/`](planificacion/application/use-cases/) y [`presentation/controllers/`](planificacion/presentation/controllers/). Registro mantiene separados sus [DTOs de aplicación](registro/application/dto/) y [DTOs HTTP](registro/presentation/dto/). Banco mantiene sus consultas agrupadas y el controlador en presentación. Common contiene piezas transversales como el reloj, la validación de identificadores y el manejo de errores HTTP.

Los tests unitarios y HTTP aislados permanecen cerca del código que verifican. Las E2E viven en `test/`, agrupadas por módulo.

## Convención de nombres

Usá términos del dominio en español, capas en inglés y archivos y carpetas en kebab-case. Nombrá clases, interfaces y tipos en PascalCase, variables y métodos en camelCase y constantes globales en UPPER_SNAKE_CASE. Conservá snake_case para el JSON público.

Por ejemplo, [`publicar-rutina.use-case.ts`](planificacion/application/use-cases/publicar-rutina.use-case.ts) coordina la publicación. [`rutina.ts`](planificacion/domain/rutina.ts) contiene el agregado y [`rutina.entity.ts`](planificacion/infrastructure/entities/rutina.entity.ts) representa la persistencia. El mapper traduce entre ambas representaciones.
