# JARVIS_AUDIT_RESPONSE — TERAPH Desktop 0.1.2

> Respuesta a la auditoría JARVIS de TERAPH 0.1.1 (evaluación provisional 78/100).
> Fase: **estabilización**. Sin reconstrucción, sin cambio de identidad visual, sin IA real, sin 3D definitivo. Coste: **0 €**.
> Fecha: 2026-11-28.

## Resumen

| Área | Resultado |
|---|---|
| Privacidad | Historial desactivable de verdad (borrado inmediato con confirmación), separación demo/real y temporal/persistente, borrado total, y conversaciones sanitarias, jurídicas y psicológicas **nunca persistidas** |
| Motor de conversación | Turnos invalidables, sesión con propietario, bloqueo síncrono y estado `cancelled`; 7 tests de carrera |
| Modo demostración | Interruptor eliminado (no se puede activar una «IA real»); simulaciones identificadas, incluido el micrófono |
| Emociones | Analizador conservado y mejorado; interfaz preparada para la señal del modelo; **detector de riesgo independiente** |
| Calidad | ESLint + react-hooks, Prettier, tests de componentes, E2E con Playwright, accesibilidad con axe y requisitos de Node exactos |
| Avatar 3D | `AVATAR_SPECIFICATION.md` (Sofía) + módulo de rig probado (blendshapes ARKit y visemas), sin dependencias 3D |
| Accesibilidad | 0 violaciones graves o críticas de WCAG 2.1 AA en 8 pantallas × 2 temas (antes había más de 150 de contraste) |
| OpenAI | `docs/BACKEND_CONTRACT.md` (solo documentación) |

**Resultados reales** (salida completa en `review/0.1.2/checks.txt`):

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | ✅ 0 errores |
| `npm run lint` (`--max-warnings=0`) | ✅ 0 errores, 0 avisos |
| `npm run format:check` | ✅ todo formateado |
| `npm test` (Vitest) | ✅ **102/102** en 7 archivos (antes 23) |
| `npm run build` | ✅ sin avisos |
| `npm run test:e2e` (Playwright + axe) | ✅ **28/28** (12 flujos + 16 de accesibilidad) |
| `npm audit` | ✅ 0 vulnerabilidades |
| `npm ls --all` (coherencia del lockfile) | ✅ árbol coherente |

---

## 1. Control de versiones

| Punto | Confirmado | Acción | Estado |
|---|---|---|---|
| Estado del repositorio | Sí: Git inicializado y **sin commits** | Revisado | — |
| Secretos y datos personales | Revisado | Búsqueda de claves, tokens, contraseñas, `.env` y emails: **ninguno**. Las rutas con el nombre de usuario se anonimizan en los informes | ✅ |
| Commit de respaldo v0.1.1 | — | Faltaba la identidad de Git y no se inventó: se pidió al usuario, que la facilitó (configuración **local** del repositorio). El árbol exacto de 0.1.1 se había guardado al inicio con `git write-tree` (`92a447f1…`); el commit `47abed2` se creó con `git commit-tree` sobre ese árbol, así que **refleja 0.1.1 exactamente** (verificado: `v0.1.1^{tree}` = `92a447f1…`) | ✅ |
| Etiqueta `v0.1.1` y rama `dev/0.1.2` | — | `main` → `v0.1.1` (`47abed2`); rama `dev/0.1.2` con los cambios de esta fase → etiqueta `v0.1.2` | ✅ |
| Finales de línea | Sí (avisos LF/CRLF) | `.gitattributes` con `eol=lf` | ✅ |

## 2. Privacidad y almacenamiento

| Problema detectado | Confirmado | Corrección | Archivos |
|---|---|---|---|
| Cambiar `saveHistory` no eliminaba de inmediato lo persistido | **Sí** | `disableHistory()` convierte las conversaciones reales en temporales y fuerza la reescritura: el disco se limpia **en el acto**. La UI pide confirmación y dice cuántas se borrarán | `stores/dataControl.ts`, `stores/conversationStore.ts`, `features/settings/SettingsPage.tsx` |
| Sin separación temporal / persistente | Sí | `Conversation.persistence: 'persistent' \| 'temporary'`. `persistableConversations()` es la **única** puerta a disco. Las temporales se marcan con «Temporal» en el chat y en el historial | `core/types/conversation.ts`, `conversationStore.ts`, `ChatPanel.tsx`, `HistoryPage.tsx` |
| Sin separación ficticio / real | Sí (`demo?: boolean`) | `Conversation.origin: 'demo' \| 'user'`. «Borrar mis conversaciones» conserva la demo; la demo se puede quitar o restaurar aparte. Migración v1→v2 | `conversationStore.ts` (migrate), `config/demoData.ts` |
| Persistencia no desactivable de forma efectiva | Sí | Con el historial desactivado ninguna conversación nueva se guarda, y reactivarlo **no** resucita las temporales | `config/privacy.ts` (`decidePersistence`) |
| Sin borrado total de datos | Sí | «Eliminar todos los datos»: borra todas las claves `teraph:*` (el adaptador expone `keys()`) y reinicia los stores | `services/storage`, `core/interfaces/platform.ts`, `platform/web`, `dataControl.ts` |
| Acciones destructivas sin confirmación (historial, memoria, preferencias) | Sí | `ConfirmHost` accesible (`alertdialog`, foco en «Cancelar», Esc y foco atrapado) para todas ellas | `components/ConfirmHost.tsx`, `stores/confirmStore.ts`, `HistoryPage.tsx`, `MemoryPage.tsx`, `SettingsPage.tsx` |
| Riesgo de almacenar datos sanitarios, jurídicos o psicológicos reales | Sí | **Política:** las conversaciones con Sofía, Adrián y Elena (`sensitiveDomain`) son **siempre temporales**. La migración descarta las conversaciones reales sensibles guardadas por 0.1.1 | `config/privacy.ts`, `config/assistants.ts`, `conversationStore.ts` |

**Pruebas:**
- `src/tests/privacy.test.ts` (12): ningún texto de Sofía llega al disco; desactivar borra al instante y no reaparece al recargar; las nuevas no se guardan; reactivar no resucita; se conserva la demo; borrado de conversaciones; borrado total con el almacenamiento vacío; migración.
- `components.test.tsx`: el interruptor pide confirmación y borra solo tras confirmar; cancelar no cambia nada.
- E2E: flujo completo con recarga real del navegador y borrado total.

## 3. Motor de conversación

| Condición de carrera | Confirmada | Corrección |
|---|---|---|
| Cancelación durante el streaming | **Sí**: el mensaje quedaba como `done` aunque estuviera incompleto | Nuevo estado `cancelled` (texto parcial y etiqueta «Respuesta interrumpida»). `invalidateRun()` aborta y marca el mensaje |
| Cambio de especialista durante una respuesta | Parcial: se abortaba, pero el mensaje quedaba en `streaming` y nada impedía escribir en la sesión | **Propietario de la sesión** (`sessionStore.ownerId`): solo la sala montada escribe. Un callback tardío de otra sala se descarta |
| Cambio de conversación | Igual que el anterior | La sala se remonta por clave (especialista, conversación, «nueva») y se aplica el mismo mecanismo |
| Envío rápido de varios mensajes | **Sí**: `busy` era estado de React y dos envíos en el mismo tick pasaban | `busyRef` síncrono: el segundo envío se ignora (test con 2 envíos → 1 turno) |
| Temporizadores activos | Parcial | Todos registrados; se limpian al enviar, cancelar y desmontar. `later()` comprueba que la sala siga montada |
| Cancelación de audio | Sí | `stopSpeaking()` al enviar, escuchar, cancelar y desmontar. `speak()` solo si el turno sigue vigente |
| Desmontaje de componentes | Parcial | `release(owner)` limpia la sesión solo si sigue siendo el propietario; no quedan mensajes en `streaming` |
| Respuestas incompletas tras recargar | **Sí**: se marcaban como `done` | La rehidratación las marca `cancelled` |
| Restauración del estado del avatar | Sí | `cancel()` deja idle, boca 0, subtítulo vacío y la emoción decae |

Además, la escucha simulada comprueba que su `AbortController` sigue vigente antes de enviar, y el **E5** está corregido (la emoción del mensaje anterior se borra al empezar a escuchar).

**Archivo:** `features/conversations/useConversationEngine.ts` (reescrito con la misma API pública y tres campos nuevos: `persistence`, `dismissSafety` y `observeDraft`, este último ya existía), `stores/sessionStore.ts`, `services/ai/index.ts` (`setAIProvider` para tests).

**Pruebas:** `src/tests/conversationEngine.test.tsx` (7, jsdom y proveedor lento controlado):
- flujo completo;
- cancelar a mitad (con `cancelled`, avatar restaurado y nada que «resucite»);
- cambiar de especialista a mitad (la sesión del nuevo intacta);
- doble envío rápido;
- desmontaje;
- conversaciones temporales;
- aviso de seguridad.

En E2E también se cubre «Detener respuesta».

## 4. Modo demostración

| Punto | Corrección |
|---|---|
| Interruptor que sugería un modo de IA real | **Eliminado** (`settingsStore` v2 con migración). `REAL_AI_AVAILABLE = false` |
| Identificación de simulaciones | Configuración → «Modo demostración» explica qué es **SIMULADO** (respuestas, micrófono, memoria, emociones) y qué es **REAL** (voz local, historial). Se mantiene la insignia «Simulación» en cada respuesta y en los subtítulos |
| Micrófono simulado | Etiqueta visible **SIMULADO** sobre el botón y `aria-label` «Hablar (micrófono simulado)». Al escuchar: «micrófono simulado: se usará una pregunta de ejemplo» |
| Cabecera de la sala | Distintivo «Modo demostración» (pantallas ≥ 1536 px) |

## 5. Sistema emocional

- **Conservado** el analizador léxico y mejorado (`lexicon-es-v2`):
  - negación por ventana de 3 palabras con paridad (doble negación), «ni X ni Y», y «sin» que solo niega la palabra siguiente;
  - contraste «pero/aunque/sin embargo» (lo posterior pesa ×1,3 y lo anterior ×0,6);
  - modismos neutralizados («me muero de risa», «estuvo de miedo»…);
  - expresiones coloquiales españolas;
  - «estafa/fraude» bajan de peso: preguntar «¿qué es una estafa?» ya no pone al avatar serio.
- **No es diagnóstico:** se dice expresamente en Configuración, en la interfaz `EmotionAnalyzer` y en la lista de simulaciones.
- **Preparado para IA:** `analyze(text, context?)` con `context.model` (emoción, intensidad y confianza). Cada lectura incluye `confidence`, `source` (`lexicon \| model \| combined`) y `secondary`. Función `combineWithModel()`.
- **El sistema emocional ya no es el único mecanismo de emergencia:** nuevo `services/safety` (`assessRisk`) con reglas propias (autolesión, violencia, emergencia médica, delito en curso) y lista de falsos positivos. Activa `SafetyBanner` con **112 / 024 / 016** de forma independiente de la emoción y de la respuesta. Hay un test que lo demuestra con un texto que el analizador emocional considera neutro y el detector marca como emergencia.

**Pruebas:** `src/tests/emotionAdvanced.test.ts` (46): negaciones complejas (6), contradictorias (3), ambiguas (5), coloquiales (8), falsos positivos (5), emergencias (3), señal del modelo (2) y detector de riesgo (14: 6 positivos, 6 negativos, independencia respecto a las emociones y recursos 112/024/016). Además se mantienen los 14 tests de `emotion.test.ts`.

Reparto real de los 102 tests: `emotionAdvanced` 46 · `emotion` 14 · `privacy` 12 · `mockProvider` 9 · `conversationEngine` 7 · `components` 7 · `avatarRig` 7.

## 6. Calidad del código

| Requisito | Estado | Detalle |
|---|---|---|
| ESLint + React Hooks | ✅ | `rules-of-hooks` y `exhaustive-deps` como **error**, `typescript-eslint` recommended y `consistent-type-imports`. **Nota:** `typescript-eslint` todavía no admite TypeScript 7 (la versión nativa no expone la API JS), así que ESLint vive aislado en `tools/lint` con TypeScript 6 **solo para analizar**; la comprobación de tipos sigue con `tsc` 7. Se instala con `npm run lint:setup` |
| Prettier | ✅ | `.prettierrc.json`; aplicado a todo el código (solo formato) |
| Tests de componentes | ✅ | Testing Library + jsdom: `ConfirmHost`, Configuración, `AssistantCard` e Historial |
| E2E (Playwright) | ✅ | Usa el **Chrome instalado** (sin descargar navegadores) y un servidor propio en el puerto 5300 (`--bypass-lock` para convivir con `npm run dev`) |
| Accesibilidad | ✅ | `@axe-core/playwright`, WCAG 2.1 A/AA, 8 pantallas × 2 temas |
| Requisitos de Node | ✅ **Corregido**: el README decía «≥ 20», lo cual era **falso** | Calculado sobre las dependencias instaladas: `react-router@8` ≥ 22.22 y `vitest@5` ^22.12 \|\| ^24 \|\| ≥ 26. Resultado: **`^22.22.0 \|\| ^24.0.0 \|\| >=26.0.0`** (`engines` en package.json y `.nvmrc` = 24) |
| Coherencia de `package-lock.json` | ✅ | `npm ls --all` sin errores. `npm ci` desde el ZIP verificado |
| Sin actualizaciones indiscriminadas | ✅ | No se actualizó ninguna dependencia existente; solo se añadieron herramientas de desarrollo |
| Script único | ✅ | `npm run check` = typecheck + lint + format + test + build |

**Correcciones colaterales detectadas por las herramientas:**
- `vite.config.ts`: escapes innecesarios en una expresión regular (ESLint).
- `useConversationEngine`: dependencia de `useCallback` inestable (`exhaustive-deps`).

## 7. Preparación del primer avatar 3D

- `AVATAR_SPECIFICATION.md`: dirección artística (Sofía), pipeline gratuito (Blender + gltf-transform), presupuestos de polígonos, texturas y tamaño, esqueleto, **41 morph targets con nombres exactos**, clips de animación, máquina de estados, lip-sync por fases, integración con R3F (carga diferida y vuelta al SVG si falla), cámara, luz, calidad por dispositivo, móvil y criterios de aceptación.
- **Código preparatorio sin dependencias 3D:**
  - `features/avatars/expression.ts`: estado facial independiente del renderizador, extraído del SVG sin cambiar su aspecto;
  - `features/avatars/rig/blendshapes.ts`: `expressionToBlendshapes`, `textToVisemes` y `REQUIRED_MORPH_TARGETS`.
- `src/tests/avatarRig.test.ts` (7): pesos válidos para todas las combinaciones estado × emoción × intensidad; reglas de error y pensamiento; conversión de texto a visemas.
- **No** se han sustituido los avatares actuales.

## 8. Diseño y accesibilidad

| Revisión | Hallazgo | Corrección |
|---|---|---|
| Contraste | **Más de 150 nodos** por debajo de 4,5:1 (axe): tono «tenue» `#5d6684` (≈ 3:1); en el tema claro, acentos turquesa y verde, aviso y error | Tokens recalculados (oscuro: tenue `#838ca9`; claro: tenue `#596079`, acento `#5242c8`, aviso `#7a4f00`, error `#a61f33`, éxito `#17694a`, acento por especialista al 50 %). **0 violaciones** |
| Navegación por teclado | **Las tarjetas de especialista solo respondían al ratón** (`onClick` en `<article>`) | Patrón *stretched link*: enlace real «Sofía, Apoyo emocional. Ver perfil» y un segundo enlace «Hablar con Sofía». E2E solo con teclado |
| Indicadores de foco | Correctos (`:focus-visible`) | Añadido `focus-within` en las tarjetas; E2E comprueba que el foco es visible |
| Nombres accesibles | Las miniaturas se anunciaban «Avatar de X, asistente de IA» dentro de cada enlace (redundante); `label-content-name-mismatch` en el historial | Miniaturas `decorative` (`aria-hidden`); se quitó la etiqueta discordante |
| Diálogos | No había | `ConfirmHost` (`alertdialog`, foco seguro y atrapado, Esc) |
| Subtítulos | Correctos | Sin cambios |
| Reducción de movimiento | Correcta | E2E que emula `prefers-reduced-motion` y verifica que no hay animaciones en bucle |
| Espacio de la sala | El aviso de error y el de seguridad podían solaparse | Contenedor apilado único para los avisos |
| Identidad visual | — | Sin cambios de diseño, salvo los ajustes de color por contraste |

## 9. Preparación para OpenAI

`docs/BACKEND_CONTRACT.md` cubre:
- proveedor intercambiable e instrucciones por especialista **en el servidor**;
- SSE con eventos `thinking/start/delta/emotion/safety/usage/done/error`;
- cancelación (cierre de conexión y `DELETE`) e idempotencia;
- presupuesto mensual con corte duro y límites por usuario y minuto (las emergencias **nunca** se bloquean por cuota);
- tabla de errores, claves solo en el servidor, protocolos y derivación por especialista, y tratamiento de datos sensibles y RGPD.

**No se ha conectado ninguna API.**

## 10. Entrega

- **Versión:** 0.1.2 (`package.json`, `APP_VERSION`).
- **Documentación actualizada:** README, ROADMAP, ARCHITECTURE, CHANGELOG y CLAUDE.md.
- **Documentos nuevos:** este archivo, `AVATAR_SPECIFICATION.md` y `docs/BACKEND_CONTRACT.md`.
- **Capturas nuevas:** `review/0.1.2/screenshots/` (10, 1920×1080). Las de 0.1.1 están en `review/screenshots/`.
- **ZIP:** `TERAPH_0.1.2_REVIEW.zip` (sin `node_modules`, `.git`, `dist`, `.env`, cachés ni datos personales).

## Archivos modificados (respecto al árbol de 0.1.1)

78 archivos (+6.401 / −627 líneas).

- **Nuevos:**
  - Configuración y herramientas: `.gitattributes`, `.nvmrc`, `.prettierignore`, `.prettierrc.json`, `playwright.config.ts`, `tools/lint/*`.
  - Documentación y pruebas: `AVATAR_SPECIFICATION.md`, `docs/BACKEND_CONTRACT.md`, `e2e/a11y.spec.ts`, `e2e/flows.spec.ts`, `review/0.1.2/*`.
  - Código: `src/components/ConfirmHost.tsx`, `src/config/privacy.ts`, `src/features/avatars/expression.ts`, `src/features/avatars/rig/blendshapes.ts`, `src/features/conversations/SafetyBanner.tsx`, `src/services/safety/index.ts`, `src/stores/confirmStore.ts`, `src/stores/dataControl.ts`.
  - Tests: `src/tests/{setup.ts, privacy.test.ts, conversationEngine.test.tsx, components.test.tsx, emotionAdvanced.test.ts, avatarRig.test.ts}`.
- **Modificados (funcional):**
  - Motor y estado: `useConversationEngine.ts`, `conversationStore.ts`, `sessionStore.ts`, `settingsStore.ts`, `memoryStore.ts`, `uiStore.ts`.
  - Pantallas: `SettingsPage.tsx`, `HistoryPage.tsx`, `MemoryPage.tsx`, `ChatPanel.tsx`, `ConversationRoomPage.tsx`, `AssistantCard.tsx`, `Sidebar.tsx`, `App.tsx`.
  - Avatares: `SvgAvatar.tsx`, `AvatarEngine.tsx`, `avatars/types.ts`.
  - Servicios y tipos: `LexiconEmotionAnalyzer.ts`, `services/ai/index.ts`, `services/storage/index.ts`, `platform/web/index.ts`, `core/types/*`, `core/interfaces/*`, `config/assistants.ts`, `config/demoData.ts`.
  - Estilos y configuración: `styles/index.css`, `vite.config.ts`, `package.json`, `package-lock.json`.
- **Solo formato (Prettier):** `WelcomePage.tsx`, `HomePage.tsx`, `SpecialistProfilePage.tsx`, `EnvironmentScene.tsx`, `DesktopLayout.tsx`, `BottomNav.tsx` y `components/ui/index.tsx` (este último también lleva el ajuste del `Slider` de 0.1.1).

## Limitaciones pendientes (honestas)

1. **Repositorio solo local:** no hay remoto (GitHub u otro) ni CI. Publicarlo requiere la decisión del usuario.
2. **IA simulada:** las respuestas siguen siendo predefinidas y el micrófono no captura audio.
3. **Detector de riesgo por reglas, solo en español y de cliente.** Es conservador, pero puede no detectar formulaciones indirectas. El contrato exige un clasificador en el servidor en la fase 03.
4. **El analizador emocional sigue siendo léxico:** sin ironía ni contexto largo; la confianza baja con mensajes mezclados.
5. **Sin pruebas manuales con lectores de pantalla** (NVDA/VoiceOver). axe cubre ~30–40 % de los criterios WCAG.
6. **E2E solo en Chrome de escritorio.** Firefox, Safari y móvil quedan para la fase móvil. No hay CI todavía (los scripts están listos).
7. **ESLint en espacio aislado** hasta que `typescript-eslint` admita TypeScript 7; habrá que unificarlo entonces.
8. **Conversaciones sensibles temporales:** se pierden al recargar. Es una decisión de privacidad deliberada para esta fase y lo explica la interfaz.
9. **E2** (voz no sincronizada con el lip-sync), **E6** (notificaciones sin uso) y **E7** (`ErrorBoundary` con `location.assign`) siguen abiertos; son de impacto bajo.
10. En el tema claro, los escenarios de los avatares siguen siendo oscuros (decisión estética, sin problema de contraste del texto).

## Control de versiones (estado final)

```
* (dev/0.1.2, tag: v0.1.2)  TERAPH 0.1.2: estabilización tras la auditoría JARVIS
* (main, tag: v0.1.1)       TERAPH Desktop 0.1.1 — respaldo previo a la auditoría JARVIS
```

- `git diff v0.1.1 v0.1.2` muestra exactamente los cambios de esta fase.
- `main` sigue en 0.1.1 hasta que se apruebe la fusión de `dev/0.1.2`.

**No se avanza a TERAPH 0.2 sin autorización.**
