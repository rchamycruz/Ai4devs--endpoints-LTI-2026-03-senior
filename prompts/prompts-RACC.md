# Prompts RACC - Registro de Instrucciones

---

## Prompt #1 — Análisis y Plan de Implementación

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Eres un experto desarrollador backend y arquitecto de software. Analiza el README.md y el contexto del proyecto en backend.
> Cada Prompt que te dé como instrucción, incluyendo este prompt, grabalos en el archivo prompts-RACC.md
> Luego crea un plan en formato markdown y registralo en el archivo plan.md para las instrucciones que están en el archivo prd-draft.md.
>
> IMPORTANTE:
> - Debes seguir la misma estructura en backend que el proyecto actual.
> - No debes modificar ningún otro endpoint existente
> - Debes regirte por la misma arquitectura, ya sea DDD u otra del proyecto.
> - Respeta los principios SOLID y CUPID.
> - Debes dividir el plan de forma tal que los Commits sean 2, uno para el primer requerimiento y otro para el segundo requerimiento. Si existen más requerimientos se deben dividir de igual forma.
> - Al final de cada requerimiento debes realizar un análisis para revisar que cumpla con los estándares del proyecto y que todo funciona.
> - De ser posible, agrega pruebas unitarias o pruebas de otro estilo que se justifiquen para el requerimiento

**Acción tomada:** Se analizó el README, la estructura del proyecto y el código existente. Se generó el archivo `plan.md` con el plan de implementación dividido en dos commits para los dos endpoints descritos en `prd-draft.md`.

---

## Prompt #2 — Ejecutar Requerimiento 1

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Revisa el plan y ejecuta el Requerimiento 1.
> Luego, marca todo lo que realizaste en el mismo plan con checks en su listado.
> Finalmente revisa que todo lo ejecutado compile sin errores

**Acción tomada:** Se implementaron los 4 archivos nuevos (`positionService.ts`, `positionController.ts`, `positionRoutes.ts`, `positionService.test.ts`) y se registró la ruta en `index.ts`. Se ejecutaron `prisma generate` y `npm install`. 5/5 pruebas unitarias pasan. Compilación TypeScript sin errores. Se actualizó `plan.md` con checks.

---

## Prompt #3 — Verificación de conformidad del Requerimiento 1

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Revisa si efectivamente el endpoint que creaste en requerimiento 1 coincide con el requerido, tanto en ruta como en funcionalidad: "GET /positions/:id/candidates" — "Este endpoint recogerá todos los candidatos en proceso para una determinada posición, es decir, todas las aplicaciones para un determinado positionID. Debe proporcionar la siguiente información básica:
>
> Nombre completo del candidato (de la tabla candidate).
>
> current_interview_step: en qué fase del proceso está el candidato (de la tabla application).
>
> La puntuación media del candidato. Recuerda que cada entrevista (interview) realizada por el candidato tiene un score"

**Acción tomada:** Se detectó que el campo del DTO estaba nombrado `currentInterviewStep` (camelCase) en lugar de `current_interview_step` (snake_case) como indica el PRD. Se corrigió el nombre en `positionService.ts` (interfaz y mapeo) y en `positionService.test.ts`. Verificado: 5/5 tests pasan y compilación TypeScript sin errores.

---

## Prompt #4 — Error al crear candidato: tabla no existe

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Me aparece este error al tratar de crear un candidato por frontend:
> Error al añadir candidato: Datos inválidos: Invalid `prisma.candidate.create()` invocation — The table `public.Candidate` does not exist in the current database.
> La url es: http://localhost:3000/add-candidate

**Acción tomada:** Las migraciones de Prisma no habían sido aplicadas a la base de datos. Se ejecutó `prisma migrate deploy` con el CLI local para crear todas las tablas del esquema. Se verificó la creación de tablas y la conectividad.

---

## Prompt #5 — Pruebas de integración contra endpoint y base de datos real

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Ahora que la conexión con la base de datos está OK y pude agregar un candidato por interfaz WEB, usa los mismos casos de uso de las pruebas unitarias pero ahora conectado directo al endpoint y a la base de datos, todas las pruebas deben estar OK.

**Acción tomada:** Se instaló `supertest` y `@types/supertest`. Se creó `src/tests/positionIntegration.test.ts` con 5 pruebas de integración que levantan datos reales en la BD (`beforeAll`), hacen peticiones HTTP contra la app Express real y limpian los datos al finalizar (`afterAll`). Se añadió guarda `NODE_ENV !== 'test'` en `app.listen()` de `index.ts` y se configuró `jest.setup.js` + `jest.config.js` con timeout de 30s. Resultado: 10/10 tests pasan (5 unitarios + 5 integración), compilación TypeScript sin errores.

Prompt 5:
Ahora que la conexión con la base de datos está OK y pude agregar un candidato por interfaz WEB, usa los mismos casos de uso de las pruebas unitarias pero ahora conectado directo al endpoint y a la base de datos, todas las pruebas deben estar OK.

---

## Prompt #6 — Ejecutar Requerimiento 2

**Fecha:** 2026-05-19

**Instrucción recibida:**

> Revisa el plan y ejecuta el Requerimiento 2
> Luego, marca todo lo que realizaste en el mismo plan con checks en su listado.
> Finalmente revisa que todo lo ejecutado compile sin errores
>
> *Recuerda añadir todos mis prompts a prompts-RACC.md*

**Acción tomada:** Se implementaron los cambios para el endpoint `PUT /candidates/:id/stage`:
- `candidateService.ts`: se añadió `updateCandidateStage()` con validaciones de existencia para candidato, aplicación y step, y protección IDOR.
- `candidateController.ts`: se añadió `updateCandidateStageController()` con validación de parámetros (400) y manejo de 404/500.
- `candidateRoutes.ts`: se añadió `router.put('/:id/stage', updateCandidateStageController)`.
- `src/tests/candidateStage.test.ts`: 5 pruebas unitarias con mocks de modelos de dominio.
- `src/tests/candidateStageIntegration.test.ts`: 8 pruebas de integración contra BD real (incluyendo test de persistencia y protección IDOR).
- `jest.config.js`: se añadió `testPathIgnorePatterns` para excluir `dist/` (stale build artifacts).

Resultado: 23/23 tests pasan (5 unit + 8 integration nuevos + 10 existentes). Compilación TypeScript sin errores. Se actualizó `plan.md` con checks en Requerimiento 2.