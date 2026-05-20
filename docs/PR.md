# feat: add Kanban endpoints — GET /positions/:id/candidates & PUT /candidates/:id/stage

### Descripción

Implementación de dos nuevos endpoints REST para el sistema de tracking de candidatos (LTI), siguiendo la arquitectura **DDD** existente del proyecto (Domain → Application → Presentation → Routes).

---

### Commits incluidos

| Hash | Descripción |
|---|---|
| `1d11072` | feat: add implementation plan and endpoint descriptions |
| `3bce622` | feat: add GET /positions/:id/candidates endpoint |
| `2d04706` | feat: implement PUT /candidates/:id/stage endpoint |

---

### Cambios por requerimiento

#### Requerimiento 1 — `GET /positions/:id/candidates`

Devuelve todos los candidatos en proceso para una posición dada, con nombre completo, etapa actual y puntuación media.

**Archivos nuevos:**
- `backend/src/routes/positionRoutes.ts`
- `backend/src/presentation/controllers/positionController.ts`
- `backend/src/application/services/positionService.ts`
- `backend/src/tests/positionService.test.ts` — 5 pruebas unitarias
- `backend/src/tests/positionIntegration.test.ts` — 5 pruebas de integración

**Archivos modificados:**
- `backend/src/index.ts` — registro de `positionRoutes` + guarda `NODE_ENV !== 'test'` en `app.listen()`
- `backend/jest.config.js` — `testTimeout: 30000`, `setupFiles`
- `backend/jest.setup.js` — establece `NODE_ENV=test`
- `backend/package.json` — dependencia `supertest`

**Respuesta ejemplo:**
```json
[
  {
    "candidateId": 1,
    "fullName": "Albert Saelices",
    "current_interview_step": "Technical Interview",
    "averageScore": 7.5
  }
]
```

---

#### Requerimiento 2 — `PUT /candidates/:id/stage`

Actualiza el `currentInterviewStep` de la `Application` de un candidato. Incluye protección contra IDOR validando que la aplicación pertenezca al candidato del parámetro de ruta.

**Archivos nuevos:**
- `backend/src/tests/candidateStage.test.ts` — 5 pruebas unitarias
- `backend/src/tests/candidateStageIntegration.test.ts` — 8 pruebas de integración

**Archivos modificados:**
- `backend/src/application/services/candidateService.ts` — nueva función `updateCandidateStage()`
- `backend/src/presentation/controllers/candidateController.ts` — nuevo `updateCandidateStageController()`
- `backend/src/routes/candidateRoutes.ts` — nueva ruta `PUT /:id/stage`
- `backend/jest.config.js` — añadido `testPathIgnorePatterns` para excluir `dist/`

**Body esperado:**
```json
{ "applicationId": 3, "currentInterviewStep": 4 }
```

**Respuesta ejemplo:**
```json
{
  "id": 3,
  "positionId": 1,
  "candidateId": 2,
  "applicationDate": "2024-05-28T00:00:00.000Z",
  "currentInterviewStep": 4,
  "notes": null
}
```

---

### Cobertura de pruebas

| Suite | Tests | Resultado |
|---|---|---|
| `positionService.test.ts` (unitarias) | 5 | ✅ |
| `positionIntegration.test.ts` (integración) | 5 | ✅ |
| `candidateStage.test.ts` (unitarias) | 5 | ✅ |
| `candidateStageIntegration.test.ts` (integración) | 8 | ✅ |
| **Total** | **23** | ✅ |

---

### Principios aplicados

- **SOLID / CUPID:** cada función tiene una única responsabilidad; `positionService` y `candidateService` no dependen de Express.
- **DDD:** las queries viven en la capa Application; los modelos de dominio encapsulan la persistencia.
- **Sin modificación de endpoints existentes:** `POST /candidates` y `GET /candidates/:id` no fueron alterados.
- **Seguridad (IDOR):** `PUT /candidates/:id/stage` valida que `applicationId` pertenezca al `candidateId` del parámetro de ruta antes de actualizar.

---

### Compilación

```
npx tsc --noEmit  →  sin errores
npx jest          →  23/23 tests pasan
```
