# BACKEND_CONTRACT — Contrato del futuro backend de IA

> Estado: **solo documentación** (TERAPH 0.1.2). No hay backend ni conexión con APIs de pago.
> Se implementará en la fase 03, **solo con autorización y presupuesto aprobado**.

## 1. Principios

1. **Claves solo en el servidor.** El navegador y la app móvil nunca reciben ni guardan claves de OpenAI u otros proveedores.
2. **Proveedor intercambiable.** El frontend solo conoce `AIProvider` (`src/core/interfaces/AIProvider.ts`). `OpenAIProvider` será un cliente HTTP de este backend, no del proveedor de IA.
3. **Seguridad en el servidor.** La detección de riesgo del cliente (`services/safety`) se mantiene como primera capa visible, pero el servidor aplica la suya, que es la que manda.
4. **Coste controlado.** Cada petición pasa por presupuesto, límites y registro de uso.
5. **Mínimo de datos.** Sin almacenamiento de contenido sanitario, jurídico o psicológico salvo consentimiento explícito y cifrado (fase 05).

## 2. Arquitectura

```
App (web / Capacitor)
   │  HTTPS + JWT de sesión (Supabase Auth)
   ▼
Edge Function  /v1/chat            ← única puerta de entrada
   ├─ auth + rate limit + presupuesto
   ├─ moderación de entrada + detector de riesgo (servidor)
   ├─ ensamblado del prompt: instrucciones del especialista (servidor) + historial recortado
   ├─ proveedor (OpenAI Responses API) en streaming      ← clave en secreto del servidor
   ├─ moderación de salida + inserción de recursos de ayuda
   └─ registro de uso (tokens, coste, latencia) SIN contenido
```

Las **instrucciones de cada especialista** viven en el servidor (versionadas). `aiInstructions` y `protocol` de `config/assistants.ts` son la fuente inicial, pero el cliente **no** puede enviar ni sobrescribir el *system prompt*.

## 3. Endpoint de conversación

### `POST /v1/chat` → `text/event-stream`

**Petición**
```json
{
  "requestId": "uuid-v4",
  "assistantId": "sofia",
  "conversationId": "c_…",
  "messages": [{ "role": "user", "content": "…" }],
  "client": { "app": "teraph-web", "version": "0.3.0", "locale": "es-ES" },
  "options": { "voice": false, "maxOutputTokens": 600 }
}
```
- `messages`: solo los turnos recientes (el servidor recorta a N tokens). Nunca incluye mensajes `system`.
- `assistantId` se valida contra una lista blanca.

**Eventos SSE** (en este orden)

| Evento | Datos | Efecto en el cliente (`AIStreamCallbacks`) |
|---|---|---|
| `meta` | `{ requestId, model, assistantId }` | — |
| `safety` | `{ level: "none" \| "elevated" \| "emergency", categories: [], resources: [{label, phone}] }` | Muestra `SafetyBanner` (prevalece sobre el detector local) |
| `thinking` | `{}` | `onThinking()` → avatar *thinking* |
| `start` | `{ messageId }` | `onStart()` → avatar *speaking* |
| `delta` | `{ text }` | `onToken(text)` |
| `emotion` | `{ emotion, intensity, confidence }` | `EmotionAnalyzer.analyze(text, { model })` → `combineWithModel` |
| `usage` | `{ inputTokens, outputTokens, costEur }` | Contador de uso (opcional) |
| `done` | `{ messageId, finishReason }` | Mensaje `done` |
| `error` | `{ code, message, retryable }` | Estado *Error* (ver §6) |

**Cancelación**
- El cliente cierra la conexión (`AbortController`). El servidor detecta la desconexión, **cancela la llamada al proveedor** y registra `finishReason: "client_cancelled"`.
- El mensaje queda `cancelled` en el cliente (ya implementado en 0.1.2).
- `DELETE /v1/chat/{requestId}` sirve de respaldo para cancelar en redes que no propagan el cierre.

**Idempotencia:** `requestId` repetido en 60 s → `409 duplicate_request` (evita dobles cobros por reintentos).

## 4. Control presupuestario y límites

| Control | Valor inicial propuesto | Dónde |
|---|---|---|
| Presupuesto mensual global | Fijado por el propietario (p. ej. 20 €) | Variable del servidor; corte duro al 100 % |
| Avisos | 50 %, 80 %, 95 % | Email/registro al propietario |
| Por usuario / día | 50 mensajes · 40.000 tokens | Tabla `usage_daily` |
| Por minuto | 6 mensajes | *Token bucket* en memoria/KV |
| Tamaño de entrada | ≤ 2.000 caracteres por mensaje | Validación |
| Tamaño de salida | `maxOutputTokens` ≤ 800 | Servidor (el cliente solo puede pedir menos) |
| Historial enviado | ≤ 6.000 tokens | Recorte por antigüedad |
| Modelo | Uno por defecto, económico; el *premium* solo por configuración del servidor | Servidor |

Superado un límite → `error` con `code: "quota_exceeded"` y mensaje amable. **Las emergencias nunca se bloquean por cuota**: si el detector de riesgo salta, se devuelven igualmente los recursos de ayuda sin llamar al modelo.

## 5. Protocolos de seguridad y derivación

1. **Entrada:** moderación y clasificador de riesgo (autolesión, violencia, emergencia médica, delito en curso, menores).
2. **Emergencia:** evento `safety` con recursos (112; 024 conducta suicida; 016 violencia de género). La respuesta del modelo se condiciona con instrucciones de crisis: validar, no diagnosticar y derivar.
3. **Por especialista** (`protocol` en el servidor):
   - **Sofía:** no diagnostica ni sustituye la terapia; deriva a profesionales y al 024.
   - **Elena:** sin diagnósticos ni dosis; ante síntomas graves, 112.
   - **Adrián:** información general, no asesoramiento vinculante; deriva a abogado colegiado o justicia gratuita.
   - **Héctor:** nunca se presenta como policía; no recibe denuncias; deriva a 112 y canales oficiales.
   - **Daniel:** no recomienda productos financieros concretos.
   - **Nora:** no actúa en nombre del usuario.
4. **Salida:** moderación, eliminación de afirmaciones de ser humano o profesional colegiado, y añadido de la advertencia del especialista si falta.
5. **Identificación:** toda respuesta se presenta como IA en la UI.
6. **Registro de incidentes:** solo metadatos (categoría, hora, especialista), sin texto, salvo consentimiento.

## 6. Errores

| `code` | HTTP | `retryable` | UI |
|---|---|---|---|
| `unauthorized` | 401 | no | Volver a iniciar sesión |
| `quota_exceeded` | 429 | no (hasta el reseteo) | Aviso de límite y hora de reinicio |
| `rate_limited` | 429 | sí (`retryAfter`) | Reintento automático con *backoff* |
| `invalid_request` | 400 | no | Mensaje genérico |
| `duplicate_request` | 409 | no | Ignorar |
| `provider_unavailable` | 503 | sí | Estado *Error* + «Reintentar» |
| `safety_blocked` | 200 + `safety` | no | Recursos de ayuda; sin respuesta del modelo |
| `internal` | 500 | sí | Estado *Error* |

El cliente ya distingue *Error* y *cancelado* (`MessageStatus`).

## 7. Datos sensibles

| Dato | Tratamiento |
|---|---|
| Contenido de conversaciones | No se guarda en el servidor por defecto. Se envía al proveedor con **retención mínima** y *opt-out* de entrenamiento |
| Sofía, Elena, Adrián | Además, en el cliente siguen siendo **temporales** hasta la fase 05 |
| Registros | Solo metadatos (ids pseudónimos, tokens, coste, latencia, códigos de error) |
| Memoria (fase 05) | Opt-in explícito por especialista, cifrada, exportable y borrable; nunca datos de salud sin consentimiento expreso |
| Menores | Sin cuentas para menores de 14 años (o la edad legal aplicable); ante indicios, protocolo específico |
| Derechos RGPD | Acceso, rectificación y supresión (el «Eliminar todos los datos» local ya existe; habrá un equivalente en el servidor) |

## 8. Cambios necesarios en el cliente (fase 03)

1. `src/services/ai/OpenAIProvider.ts`: implementa `AIProvider` consumiendo el SSE del §3.
2. Registrarlo en `services/ai/index.ts` y poner `REAL_AI_AVAILABLE = true` solo cuando exista el backend.
3. Configuración → «Modo demostración» pasa a ser un selector real (Demostración / IA) **con consentimiento**.
4. `SafetyBanner` acepta los recursos del evento `safety`.
5. `EmotionAnalyzer.analyze(text, { model })` con el evento `emotion`.

Coste de esta fase: 0 €. El contrato se revisará antes de implementar.
