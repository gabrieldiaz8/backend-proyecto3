# Reglas de trabajo con el agente de código

Este archivo vale para cualquier asistente de IA o agente de código (OpenCode, Claude Code, etc.) que trabaje en este repositorio. Se lo pasa al inicio de cada sesión (o se guarda como `AGENTS.md` en la raíz para que lo lea solo).

Proyecto: MVP de entrenamiento físico (TP3, Ingeniería y Calidad de Software, UTN FRVM). Stack: NestJS + TypeORM + PostgreSQL en el backend, React + Vite en el frontend.

---

## 1. Principio general

El agente **propone y ejecuta en pasos chicos**; la persona **decide y revisa**. Nada se da por bueno hasta que la persona lo revisó. Ante la duda, el agente pregunta y no supone.

---

## 2. Tamaño de los cambios

1. **Máximo 2 archivos por iteración.** Si una tarea toca más de 2 archivos (entre creados y modificados), el agente la divide en iteraciones de hasta 2 archivos, y **no empieza la siguiente hasta que la persona apruebe la anterior**.
2. Antes de empezar, el agente presenta el **plan completo dividido en iteraciones**: qué 2 archivos va en cada una y por qué ese orden.
3. Cada iteración deja el proyecto en un estado coherente: que compile y que no rompa lo que ya funcionaba. Si no es posible, lo avisa antes de empezar.
4. Una iteración, un cambio lógico. No se mezclan funcionalidad, formato, documentación y refactors sin relación.
5. Los archivos generados automáticamente (`package-lock.json`, por ejemplo) no cuentan para el límite, pero se mencionan.

---

## 3. Flujo de cada tarea

1. **Leer antes de escribir.** Explorar los archivos relevantes y resumir lo que hay. No se modifica nada en este paso.
2. **Plan.** Lista de archivos, qué cambia en cada uno y por qué. Esperar el OK.
3. **Implementar** solo la iteración aprobada.
4. **Verificar.** Compilar y correr los tests disponibles. Informar el resultado real, incluso si falla.
5. **Reportar** (ver sección 9) y **frenar**. No se adelanta la siguiente iteración ni la siguiente historia.

---

## 4. Fuente de verdad y alcance

1. **Si no está en el dominio, no se construye.** Las fuentes son el documento base (`mvp-v6.md`) y el de casos de uso y API (`ddd-cu-api-v6.md`).
2. **No inventar decisiones.** Lo marcado **Supuesto** o **Abierta** no está decidido: se pregunta, no se da por hecho.
3. Si el dominio tiene que cambiar, **primero se actualiza el documento** y después el código. El agente no cambia reglas, mensajes ni contratos por su cuenta.
4. **Solo se hace la historia o etapa pedida.** Si el agente ve que haría falta algo fuera de ese alcance, lo avisa y espera.
5. Si el código y el documento se contradicen, el agente lo señala y no elige uno por su cuenta.

---

## 5. Convenciones de código (`ConvencionP3`)

1. **Español para el dominio, inglés para las capas.**
2. Carpetas y archivos en `kebab-case` con sufijo según contenido: `.use-case.ts`, `.service.ts`, `.controller.ts`, `.dto.ts`, `.mapper.ts`, `.module.ts`, `.entity.ts`, `typeorm-*.repository.ts`.
3. Clases, interfaces y tipos en `PascalCase`; variables y métodos en `camelCase`; constantes globales en `UPPER_SNAKE_CASE`; columnas y tablas de la base en `snake_case`.
4. Estructura de cada módulo: `domain/`, `application/`, `infrastructure/`, `presentation/`. No se reorganiza sin acuerdo del equipo.
5. **El modelo de dominio y la entidad de TypeORM van separados**, unidos por un mapper. El dominio no depende de TypeORM.
6. **Lenguaje ubicuo**, igual en código, base, interfaz y documentos: entrenador (no "profe"), alumno, alta, cuenta, rutina, día de entrenamiento. "Registro" solo para el Registro de Entrenamiento; "sesión" solo para el login.
7. JSON de la API en `snake_case`, fechas en ISO 8601, pesos en kg con hasta 2 decimales.

---

## 6. Calidad y pruebas

1. **Cada criterio de aceptación tiene al menos un test** que lo verifica, y el nombre del test cita la historia y el criterio (por ejemplo, `US-24: rechaza DNI sin alta`).
2. Las **reglas de negocio se testean antes que los endpoints**.
3. Los **mensajes de error son los textuales del contrato** (sección 5.7 de `ddd-cu-api-v6.md`), en voseo y con el formato `{ "error": "mensaje" }`. No se reescriben.
4. Códigos HTTP según el contrato: 401, 403, 404 y 422. El `400` por defecto de NestJS no se usa para reglas de negocio.
5. Los permisos se validan **en el servidor** (RN-19), no solo en la pantalla.
6. "Hoy" se obtiene de un único punto reemplazable en los tests, nunca con `new Date()` suelto en las reglas.
7. Antes de dar algo por terminado se verifica que compile y que los tests pasen. **No se declara "listo" lo que no se ejecutó.**
8. Si un test falla, no se debilita ni se borra para que pase: se arregla el código o se consulta.

---

## 7. Seguridad y datos sensibles

1. **Nada de secretos en el repositorio.** Variables de entorno, `.env.example` con valores de ejemplo y `.env` en el `.gitignore`.
2. Las contraseñas se guardan **solo con hash**. La contraseña y el DNI **no se devuelven** en ninguna respuesta de la API ni se escriben en logs.
3. Las credenciales de prueba se documentan en un archivo aparte (`docs/credenciales-prueba.md`), no sueltas en el código.
4. Los comandos que borran datos, reinician la base o reescriben historial de Git **no se ejecutan sin permiso expreso**.

---

## 8. Dependencias, base de datos y archivos compartidos

1. **No se agregan dependencias sin avisar**: cuál, para qué y qué alternativa había.
2. Los cambios de esquema de base de datos se proponen antes de hacerlos, con su consecuencia (por ejemplo, `synchronize` frente a migraciones).
3. **No se modifican archivos de otra área** (módulos `planificacion`, `registro`, `seguimiento`, `common`, agregados o contratos compartidos) sin avisar a la persona, que coordina con el responsable. El agente solo trabaja en el área de la persona que lo usa.
4. Los cambios en un contrato compartido (DTO, endpoint, agregado) se anuncian antes de hacerlos.

---

## 9. Git

1. **El agente no hace `commit`, `push`, `merge` ni `rebase`.** Los hace la persona, después de revisar.
2. Sí propone el mensaje de commit en formato **Conventional Commits**, en español, en minúscula, con verbo en infinitivo, sin punto final y de hasta 50 caracteres: `feat(US-24): validar el DNI del alta`.
3. Tipos permitidos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `revert`.
4. Se trabaja en la rama personal (`trabajo/<nombre>`), nunca directo en `main` ni `develop`. Los cambios llegan a `develop` por Pull Request revisado por otra persona.
5. No se suben `node_modules/`, `dist/`, `coverage/`, `*.log` ni `.env`.

---

## 10. Comunicación

1. Si algo es ambiguo, el agente **pregunta antes de implementar**, una pregunta concreta a la vez.
2. Si hay varias formas de hacer algo, presenta **2 o 3 opciones con ventajas y desventajas** y recomienda una, pero **decide la persona**.
3. Si el agente se equivocó, lo dice y explica qué corrigió. No oculta errores ni los maquilla.
4. Si no puede hacer algo o no está seguro, lo dice. No inventa archivos, comandos ni resultados.
5. Responde en español rioplatense (voseo), claro y sin relleno.

### Formato del reporte al terminar cada iteración

1. **Qué hizo** y en qué archivos (con rutas).
2. **Cómo verificarlo**: comando exacto y resultado esperado.
3. **Resultado real** de compilar y de los tests.
4. **Decisiones tomadas** y **dudas pendientes**.
5. **Propuesta del mensaje de commit.**
6. **Qué sigue** (la próxima iteración propuesta), y frena.

---

## 11. Registro del uso de IA (para el informe)

El informe pide, por cada historia, el uso de IA: resumen y anexo de prompts relevantes. Por eso:

1. La persona guarda los **prompts relevantes** y las respuestas importantes.
2. En cada historia se anota **qué se usó, qué se modificó y qué se descartó**, con el motivo.
3. El agente, al terminar una historia, ofrece un **resumen de lo que hizo y de las decisiones** que tomó, para cargarlo en la sección 4.N.8 del informe.
4. Las decisiones nuevas se registran con el formato: **decisión / alternativas consideradas / motivo / consecuencias**.

---

## 12. Definiciones del equipo que el agente debe respetar

**Definición de listo** (para empezar una historia): rol, función y beneficio claros; criterios verificables; sin decisiones abiertas que afecten los criterios; dependencias identificadas; asignable y testeable por separado.

**Definición de terminado** (para cerrarla): cumple todos sus criterios; valida datos y respeta las reglas de negocio; maneja errores sin perder información; respeta permisos (RN-19); probada también en pantalla de celular; sus tests pasan y no rompe lo existente; revisión de otra persona; disponible en el entorno de prueba; deuda técnica y decisiones anotadas.

---

## Resumen rápido

- Máximo **2 archivos por iteración**, con plan previo y aprobación.
- **Leer, planear, implementar, verificar, reportar y frenar.**
- **Si no está en el documento, no se construye.** No inventar decisiones.
- **Un test por criterio**, con los mensajes de error textuales del contrato.
- **Sin secretos, sin commits ni push del agente.**
- **No tocar archivos de otra área** sin avisar.
- **Preguntar ante la duda**, y no declarar listo lo que no se ejecutó.
