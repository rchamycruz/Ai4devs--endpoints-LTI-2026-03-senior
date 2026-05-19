# Plan de Implementación — Nuevos Endpoints Kanban

**Proyecto:** LTI - Talent Tracking System  
**Fecha:** 2026-05-19  
**Referencia:** `docs/prd-draft.md`

---

## Contexto del Proyecto

El proyecto sigue una arquitectura **DDD (Domain-Driven Design)** con separación por capas:

| Capa | Directorio | Responsabilidad |
|---|---|---|
| Domain | `src/domain/models/` | Entidades con lógica de persistencia (save, findOne) |
| Application | `src/application/services/` | Orquestación de lógica de negocio |
| Presentation | `src/presentation/controllers/` | Controladores HTTP (Request/Response) |
| Routes | `src/routes/` | Definición de rutas Express |

**Modelos relevantes del esquema Prisma:**
- `Application`: positionId, candidateId, currentInterviewStep, interviews[]
- `Candidate`: firstName, lastName, email, phone, address
- `Interview`: applicationId, interviewStepId, score
- `InterviewStep`: id, name, orderIndex, interviewFlowId
- `Position`: id, companyId, interviewFlowId, title, status

---

## Requerimiento 1 — `GET /positions/:id/candidates`

**Descripción:** Devuelve todos los candidatos en proceso para una posición dada.  
**Datos requeridos por candidato:** nombre completo, etapa actual de entrevista (nombre del paso), puntuación media.

### Archivos a crear

```
backend/src/
  routes/
    positionRoutes.ts              ← nueva
  presentation/controllers/
    positionController.ts          ← nueva
  application/services/
    positionService.ts             ← nueva
  tests/
    positionService.test.ts        ← nueva (pruebas unitarias)
```

### Archivos a modificar

```
backend/src/
  index.ts                         ← registrar positionRoutes
```

### Detalle de implementación

#### 1. `positionService.ts` — Capa Application

```typescript
// Función principal
getCandidatesByPositionId(positionId: number): Promise<CandidateStageDTO[]>
```

**Lógica:**
1. Consultar en Prisma todas las `Application` donde `positionId = id`, incluyendo:
   - `candidate` (firstName, lastName)
   - `interviewStep` (name — vía relación `currentInterviewStep → InterviewStep.id`)
   - `interviews` (score)
2. Para cada aplicación, calcular el promedio de `interview.score` (ignorar nulls).
3. Mapear al DTO:

```typescript
interface CandidateStageDTO {
  candidateId: number;
  fullName: string;
  currentInterviewStep: string;
  averageScore: number | null;
}
```

#### 2. `positionController.ts` — Capa Presentation

```typescript
export const getCandidatesByPosition = async (req: Request, res: Response) => {
  // 1. Parsear y validar :id (número entero, > 0)
  // 2. Llamar positionService.getCandidatesByPositionId(id)
  // 3. Retornar 200 con array de CandidateStageDTO
  // 4. Manejar: 400 (id inválido), 404 (posición no existe), 500 (error interno)
}
```

#### 3. `positionRoutes.ts` — Capa Routes

```typescript
router.get('/:id/candidates', getCandidatesByPosition);
```

#### 4. `index.ts` — Registro de ruta

```typescript
import positionRoutes from './routes/positionRoutes';
app.use('/positions', positionRoutes);
```

### Pruebas unitarias — `positionService.test.ts`

Usar **Jest** con mock de `PrismaClient` (patrón `jest.mock`).

| Test | Descripción |
|---|---|
| `should return candidates with fullName, step and avgScore` | Caso feliz: posición con 2 candidatos, scores presentes |
| `should return averageScore null when no interviews exist` | Candidato sin entrevistas registradas |
| `should return averageScore null when all interview scores are null` | Entrevistas presentes pero todos los scores son null |
| `should return empty array when position has no applications` | Posición sin aplicantes |
| `should throw error when position does not exist` | Position no encontrada → error |

### Pruebas de integración — `positionIntegration.test.ts` ✅ REALIZADO

Usar **supertest** + **PrismaClient real** contra la base de datos PostgreSQL.

**Setup (`beforeAll`):** crear Company, InterviewType, InterviewFlow, 2 InterviewSteps, Employee, 2 Positions, 3 Candidates, 3 Applications, 5 Interviews con scores controlados.

**Teardown (`afterAll`):** eliminar todos los registros creados en orden FK-safe.

| Test | Descripción | Resultado |
|---|---|---|
| `should return candidates with fullName, current_interview_step and averageScore` | Albert (avg 7.5) y Maria (avg 7.67) con steps correctos | ✅ |
| `should return averageScore null when candidate has no interviews` | Candidato sin `Interview` → `averageScore: null` | ✅ |
| `should return empty array when position has no applications` | Posición vacía → `[]` | ✅ |
| `should return 400 when id is not a number` | `/positions/abc/candidates` → HTTP 400 | ✅ |
| `should return 404 when position does not exist` | positionId=999999 → HTTP 404 | ✅ |

**Infraestructura añadida:**
- `jest.setup.js` — establece `NODE_ENV=test`
- `jest.config.js` — `testTimeout: 30000`, `setupFiles`
- `src/index.ts` — guarda `NODE_ENV !== 'test'` en `app.listen()`

### Respuesta esperada

```json
HTTP 200
[
  {
    "candidateId": 1,
    "fullName": "Albert Integration",
    "current_interview_step": "Technical Interview",
    "averageScore": 7.5
  }
]
```

### Análisis de calidad — Requerimiento 1

- **SOLID - Single Responsibility:** cada archivo tiene una única razón de cambio.
- **SOLID - Open/Closed:** el servicio puede extenderse con filtros sin modificar el controlador.
- **CUPID - Composable:** `positionService` no depende de Express; puede usarse desde cualquier entrada.
- **DDD:** no se expone Prisma directamente en el controlador; la query vive en la capa de servicio de aplicación.
- **Sin modificación de endpoints existentes:** se crea `positionRoutes.ts` separada; `candidateRoutes.ts` no se toca.
- **Seguridad:** validación de `id` antes de la consulta; no se exponen datos internos del modelo (DTO explícito).

---

## Requerimiento 2 — `PUT /candidates/:id/stage`

**Descripción:** Actualiza el campo `currentInterviewStep` de la `Application` de un candidato específico.  
**Body esperado:** `{ "applicationId": number, "currentInterviewStep": number }`

### Archivos a crear

```
backend/src/
  tests/
    candidateStage.test.ts         ← nueva (pruebas unitarias del nuevo método) ✅ REALIZADO
    candidateStageIntegration.test.ts ← nueva (pruebas de integración) ✅ REALIZADO
```

### Archivos a modificar

```
backend/src/
  application/services/
    candidateService.ts            ← agregar updateCandidateStage() ✅ REALIZADO
  presentation/controllers/
    candidateController.ts         ← agregar updateCandidateStageController() ✅ REALIZADO
  routes/
    candidateRoutes.ts             ← agregar PUT /:id/stage ✅ REALIZADO
```

> **Nota:** solo se agregan nuevas funciones/rutas; no se modifican las existentes.

### Detalle de implementación

#### 1. `candidateService.ts` — Capa Application (adición)

```typescript
export const updateCandidateStage = async (
  candidateId: number,
  applicationId: number,
  newInterviewStepId: number
): Promise<Application>
```

**Lógica:**
1. Verificar que el candidato existe (`Candidate.findOne(candidateId)`).
2. Verificar que la `Application` existe y pertenece a ese candidato (`Application.findOne(applicationId)` + validar `candidateId`).
3. Verificar que el `InterviewStep` de destino existe.
4. Actualizar `application.currentInterviewStep = newInterviewStepId` y llamar `application.save()`.
5. Retornar la aplicación actualizada.

#### 2. `candidateController.ts` — Capa Presentation (adición)

```typescript
export const updateCandidateStageController = async (req: Request, res: Response) => {
  // 1. Parsear :id (candidateId)
  // 2. Extraer applicationId y currentInterviewStep del body
  // 3. Validar tipos (números enteros positivos)
  // 4. Llamar updateCandidateStage(candidateId, applicationId, currentInterviewStep)
  // 5. Retornar 200 con la aplicación actualizada
  // 6. Manejar: 400 (parámetros inválidos), 404 (candidato/aplicación/step no encontrado), 500
}
```

#### 3. `candidateRoutes.ts` — Capa Routes (adición)

```typescript
router.put('/:id/stage', updateCandidateStageController);
```

> Se añade al router existente, sin alterar las rutas `POST /` ni `GET /:id`.

### Pruebas unitarias — `candidateStage.test.ts` ✅ REALIZADO

| Test | Descripción | Resultado |
|---|---|---|
| `should update currentInterviewStep successfully` | Caso feliz: candidato, aplicación y step válidos | ✅ |
| `should throw 404 when candidate does not exist` | `candidateId` no encontrado | ✅ |
| `should throw 404 when application does not belong to candidate` | `applicationId` de otro candidato | ✅ |
| `should throw 404 when application does not exist` | `applicationId` inexistente | ✅ |
| `should throw 404 when interviewStep does not exist` | `newInterviewStepId` inexistente | ✅ |

### Pruebas de integración — `candidateStageIntegration.test.ts` ✅ REALIZADO

Usar **supertest** + **PrismaClient real** contra la base de datos PostgreSQL.

**Setup (`beforeAll`):** reusar el mismo patrón del Req 1 — crear Company, InterviewFlow, InterviewType, 2 InterviewSteps, Position, 2 Candidates (uno "ajeno" para test IDOR), 2 Applications.

**Teardown (`afterAll`):** eliminar todos los registros en orden FK-safe.

| Test | Descripción | Resultado |
|---|---|---|
| `should update currentInterviewStep successfully` | PUT válido → HTTP 200 con `currentInterviewStep` actualizado al nuevo stepId | ✅ |
| `should return 400 when candidateId is not a number` | `/candidates/abc/stage` → HTTP 400 | ✅ |
| `should return 400 when body is missing required fields` | Body vacío o sin `applicationId` / `currentInterviewStep` → HTTP 400 | ✅ |
| `should return 400 when body fields are not integers` | Body con strings → HTTP 400 | ✅ |
| `should return 404 when candidate does not exist` | `candidateId` inexistente → HTTP 404 | ✅ |
| `should return 404 when application does not belong to candidate` | `applicationId` de otro candidato → HTTP 404 (protección IDOR) | ✅ |
| `should return 404 when interviewStep does not exist` | `currentInterviewStep` con stepId inexistente → HTTP 404 | ✅ |
| `should persist the change in the database` | Después del PUT, consultar la BD directamente y verificar el nuevo step | ✅ |

### Respuesta esperada

```json
HTTP 200
{
  "id": 3,
  "positionId": 1,
  "candidateId": 2,
  "applicationDate": "2024-05-28T00:00:00.000Z",
  "currentInterviewStep": 4,
  "notes": null
}
```

### Análisis de calidad — Requerimiento 2

- **SOLID - Single Responsibility:** la función `updateCandidateStage` tiene una sola responsabilidad: actualizar la etapa.
- **SOLID - Interface Segregation:** no se modifica la firma de funciones existentes en el servicio.
- **CUPID - Predictable:** el nombre del método y parámetros son autodescriptivos.
- **DDD:** las verificaciones de existencia se hacen con los métodos `findOne` del modelo de dominio.
- **Sin modificación de endpoints existentes:** el `PUT /:id/stage` se agrega al final del router; `POST /` y `GET /:id` no cambian.
- **Seguridad:** se valida que la aplicación pertenezca al candidato del parámetro de ruta, evitando IDOR (Insecure Direct Object Reference).

---

## Orden de Commits

### Commit 1 — `feat: add GET /positions/:id/candidates endpoint`

**Archivos incluidos:**
- `src/routes/positionRoutes.ts` *(nuevo)*
- `src/presentation/controllers/positionController.ts` *(nuevo)*
- `src/application/services/positionService.ts` *(nuevo)*
- `src/tests/positionService.test.ts` *(nuevo — unitarias)*
- `src/tests/positionIntegration.test.ts` *(nuevo — integración)*
- `src/index.ts` *(modificado — registro de ruta + guarda NODE_ENV)*
- `jest.config.js` *(modificado — timeout + setupFiles)*
- `jest.setup.js` *(nuevo — NODE_ENV=test)*

### Commit 2 — `feat: add PUT /candidates/:id/stage endpoint`

**Archivos incluidos:**
- `src/application/services/candidateService.ts` *(modificado — nueva función)*
- `src/presentation/controllers/candidateController.ts` *(modificado — nuevo controlador)*
- `src/routes/candidateRoutes.ts` *(modificado — nueva ruta PUT)*
- `src/tests/candidateStage.test.ts` *(nuevo — unitarias)*
- `src/tests/candidateStageIntegration.test.ts` *(nuevo — integración)*

---

## Checklist Final por Commit

### Commit 1
- [x] `positionRoutes.ts` registrada en `index.ts`
- [x] Retorna 404 si la posición no existe
- [x] Calcula correctamente `averageScore` (null si sin scores)
- [x] Pruebas unitarias pasan — 5/5 ✓
- [x] Pruebas de integración pasan contra BD real — 5/5 ✓
- [x] No se rompe ningún test existente
- [x] Compilación TypeScript sin errores (`npm run build`)

### Commit 2
- [x] Nueva ruta `PUT /:id/stage` no colisiona con rutas existentes
- [x] Protección IDOR: valida que la aplicación pertenece al candidato
- [x] Retorna 404 diferenciado para candidato, aplicación y step
- [x] Pruebas unitarias pasan — 5/5 ✓ (`npm test`)
- [x] Pruebas de integración pasan contra BD real — 8/8 ✓
- [x] No se rompe ningún test existente — 23/23 ✓
- [x] Compilación TypeScript sin errores (`npx tsc --noEmit`)
