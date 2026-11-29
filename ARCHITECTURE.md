# Arquitectura de TERAPH

## Principios

1. **La interfaz no conoce los servicios concretos.** Los componentes hablan con interfaces (`AIProvider`, `PlatformServices`) y nunca con OpenAI, el micrófono o `localStorage` directamente.
2. **La lógica no depende del tamaño de pantalla.** Solo los *layouts* consultan `useLayoutMode()`. Los stores, el motor de conversación y la configuración de especialistas funcionan igual en desktop y en móvil.
3. **Todo lo de plataforma va detrás de adaptadores.** La web implementa `src/platform/web`. Capacitor (iOS/Android) aportará `src/platform/capacitor` con el mismo contrato.
4. **Configuración antes que código.** Añadir un especialista consiste en añadir un objeto en `config/assistants.ts` y su banco de respuestas demo.

## Capas

```
┌────────────────────────── UI ──────────────────────────┐
│ layouts/ (desktop, responsive)   features/*  (páginas) │
│ components/ui (sistema de diseño)                      │
├──────────────────── Estado / Lógica ───────────────────┤
│ stores/ (Zustand)   features/conversations/            │
│                     useConversationEngine (orquestador)│
├────────────────────── Servicios ───────────────────────┤
│ services/ai (AIProvider → MockAIProvider)              │
│ services/emotion (EmotionAnalyzer, expresividad)       │
│ services/safety (detector de riesgo, independiente)    │
│ services/audio (fachada de voz y sonidos)              │
│ services/storage (persistencia vía adaptador)          │
├─────────────────────── Plataforma ─────────────────────┤
│ platform/web  →  (futuro) platform/capacitor           │
├──────────────────────── Núcleo ────────────────────────┤
│ core/types · core/interfaces · core/constants          │
│ config/ (especialistas, navegación, datos demo)        │
└────────────────────────────────────────────────────────┘
```

Las capas inferiores no importan nada de las superiores.

## Estructura de carpetas

```
src/
├── app/              Entrada, App y router (pantallas con carga diferida)
├── components/       UI reutilizable (Button, Switch, Slider, Logo, ErrorBoundary, ConfirmHost…)
├── layouts/
│   ├── desktop/      DesktopLayout + Sidebar
│   └── responsive/   useLayoutMode + BottomNav (base móvil)
├── features/
│   ├── welcome/      Pantalla de bienvenida
│   ├── home/         Dashboard
│   ├── assistants/   Listado, tarjeta y perfil de especialista
│   ├── conversations/ Sala, ChatPanel, SafetyBanner, historial y motor de conversación
│   ├── avatars/      AvatarEngine, SvgAvatar, EnvironmentScene, expression.ts, rig/ (blendshapes 3D)
│   ├── memory/       Gestión de memoria (demo)
│   └── settings/     Configuración
├── core/
│   ├── types/        Tipos de dominio
│   ├── interfaces/   AIProvider y adaptadores de plataforma
│   ├── providers/    SettingsEffects (tema, contraste, movimiento)
│   └── constants/    Rutas, breakpoints, textos legales
├── services/         ai/ · emotion/ · safety/ · audio/ · storage/
├── platform/web/     Implementación web de los adaptadores
├── config/           assistants.ts · privacy.ts · navigation.ts · demoData.ts
├── hooks/            Utilidades (formato de fechas, ids)
├── stores/           settings · ui · conversations · session · memory · confirm · dataControl
├── styles/           index.css (design tokens)
└── tests/            Unitarios y de componentes (Vitest + Testing Library)
e2e/                  Playwright: flujos + accesibilidad (axe)
tools/lint/           ESLint aislado (ver «Calidad»)
docs/                 BACKEND_CONTRACT.md
```

`welcome/` y `home/` son *features* adicionales a la estructura propuesta, para que cada pantalla viva en su propio módulo.

## Flujo de una conversación

```
ChatPanel / micrófono
      │ send(texto)
      ▼
useConversationEngine ──► conversationStore (añade mensaje del usuario)
      │
      ├─► AIProvider.generate(request, callbacks, AbortSignal)
      │      onThinking → sessionStore.avatarState = 'thinking'
      │      onStart    → 'speaking' + mensaje vacío en streaming
      │      onToken    → actualiza mensaje, subtítulo y mouthOpen (lip-sync)
      │
      ├─► audioService.speak() (voz local del navegador, opcional)
      └─► 'idle'   (o 'error' → aviso → 'idle')
```

- `sessionStore` es efímero: guarda el estado del avatar, el subtítulo, el error y `mouthOpen`.
- `conversationStore` se persiste mediante el adaptador de almacenamiento. Respeta la opción «Guardar historial».

## Concurrencia del motor (0.1.2)

`useConversationEngine` es el único que escribe en la sesión. Sus garantías:

| Mecanismo | Qué evita |
|---|---|
| **Turno (`runRef`)**: cada envío incrementa un contador; cancelar, desmontar o enviar de nuevo lo invalida | Que callbacks antiguos (tokens o fin de respuesta) modifiquen nada |
| **Propietario de la sesión** (`sessionStore.ownerId`, `claim`/`release`) | Que una respuesta de otro especialista o conversación toque el avatar o los subtítulos de la sala actual |
| **`busyRef` síncrono** | Dos envíos en el mismo instante |
| **`MessageStatus = 'cancelled'`** (texto parcial y «Respuesta interrumpida») | Confundir respuestas cortadas con completas; al recargar, `streaming` pasa a `cancelled` |
| Limpieza en `cancel` y al desmontar: temporizadores, audio, escucha y decaimiento emocional | Efectos tardíos y fugas |

Lo cubren los tests de `src/tests/conversationEngine.test.tsx`.

## Privacidad y almacenamiento (0.1.2)

```
Conversation { origin: 'demo' | 'user', persistence: 'persistent' | 'temporary' }

decidePersistence(assistant, saveHistory)          ← config/privacy.ts
  sensitiveDomain (Sofía, Adrián, Elena) → temporary   (política de la fase)
  historial desactivado                  → temporary
  resto                                  → persistent

persistableConversations()  ← ÚNICA puerta a disco (partialize de Zustand)
  temporary → nunca · demo → sí · user → solo si saveHistory y no es sensible
```

- **Acciones** (`stores/dataControl.ts`): `disableHistory` (borra del disco **en el acto**), `enableHistory`, `deleteUserHistory`, `wipeAllData` (todas las claves `teraph:*` mediante `StorageAdapter.keys()`).
- **Confirmación:** toda acción destructiva pasa por `confirmAction()` → `<ConfirmHost/>`.
- **Migraciones:** `conversations` v1→v2 (`demo` pasa a `origin`; descarta conversaciones reales sensibles antiguas) y `settings` v1→v2 (elimina `demoMode`).

Lo cubren `src/tests/privacy.test.ts` (simula la recarga rehidratando desde el almacenamiento) y los E2E con recarga real del navegador.

## Seguridad (detector de riesgo)

`services/safety/assessRisk()` es **independiente** del sistema emocional:
- reglas conservadoras para autolesión, violencia, emergencia médica y delito en curso, más una lista de falsos positivos coloquiales;
- si detecta riesgo, el motor activa `sessionStore.safety` y la sala muestra `SafetyBanner` (112, y además 024 o 016 según el caso), sea cual sea la respuesta del asistente.

En la fase de IA real se sumará una clasificación en el servidor ([docs/BACKEND_CONTRACT.md](docs/BACKEND_CONTRACT.md)).

## Sistema de IA

```ts
interface AIProvider {
  id: string; label: string; simulated: boolean
  generate(req: AIRequest, cb?: AIStreamCallbacks, signal?: AbortSignal): Promise<AIResponse>
}
```

- **MockAIProvider** (actual) elige la respuesta por palabras clave sin distinguir acentos, simula el tiempo de pensamiento, emite las palabras en streaming y admite cancelación. Todas sus respuestas llevan `simulated: true` y la interfaz las marca con la insignia «Simulación».
- **OpenAIProvider** (futuro) se registrará en `services/ai/index.ts`. Llamará a un **backend propio**, por ejemplo una Supabase Edge Function, que es quien guarda la clave. **Nunca habrá claves de API en el frontend.**
- Las instrucciones de sistema de cada especialista ya existen en `config/assistants.ts` (`aiInstructions` y `protocol`).

## Sistema de avatares

`AvatarEngine` es la fachada que usa toda la UI:

```tsx
<AvatarEngine assistant={a} state="speaking" mouthOpen={0.6} quality="high" renderer="three" speech={subtitle} />
```

- **Renderizadores:** `svg` (siempre disponible) y `three` (0.2.0). `canUseThree()` decide: 3D solo si se pide, no es una miniatura, el especialista tiene `avatar.model`, hay WebGL y no ha fallado antes. Si no, SVG.
- **Capacidades declaradas** (`AvatarCapabilities`): el SVG implementa respiración, parpadeo, movimiento de cabeza y cuerpo, expresiones, lip-sync básico y animaciones de escucha, pensamiento y conversación. Los gestos quedan para el 3D.
- **Estados:** `idle | listening | thinking | speaking | error`. Cada uno tiene su expresión (cejas, mirada, sonrisa, inclinación) y su efecto (halo, anillos pulsantes, anillo giratorio, ondas de audio o halo rosado).
- **Lip-sync:** el motor calcula `mouthOpen` (0 a 1) según las vocales de cada palabra. Con audio real se sustituirá por visemas o por la amplitud del audio, sin tocar la UI.
- Todo se renderiza en el dispositivo, sin servidores de renderizado.

## Motor 3D (0.2.0)

```
AvatarEngine ──lazy()──► ThreeAvatar (chunk diferido: three + R3F, ~260 KB gzip)
  │  SVG visible mientras carga ─┐                    │
  │  y como fallback ◄───────────┴── ThreeErrorBoundary / sin WebGL / contexto perdido
  ▼
 <Canvas alpha, dpr por calidad, frameloop 'never' con la pestaña oculta>
   Lights (3 preajustes) · CameraRig (busto / primer plano) · DepthBokeh
   AvatarModel ── useLoader(GLTFLoader) → SkeletonUtils.clone
      por fotograma (useFrame):
        1. AnimationMixer: idle_breathe (base) + capa ADITIVA por estado (animationPlan)
        2. resolveExpression → expressionToBlendshapes  (rig/, expression.ts)
        3. BlinkController · VisemeScheduler(textToVisemes)
        4. dampValue por canal (boca 50 ms · expresión 220 ms) → morphTargetInfluences
        5. Mirada: huesos LeftEye/RightEye + SaccadeController
        6. Cabeza: capa aditiva amortiguada sobre la pose del mixer
        7. FpsMeter + FpsGovernor (bajada automática de calidad)
        8. Telemetría ~4 Hz → avatarDebugStore (Lab y ?avatarDebug=1)
      al desmontar: disposeObject3D + useLoader.clear (R3F libera el contexto)
```

- **Lógica pura testeable** (`features/avatars/three/`): `expressionDamping`, `blink`, `visemeScheduler`, `animationPlan`, `quality` (perfiles, `motionProfile`, `FpsGovernor`), `gaze`, `resources` (`detectWebGL`, `disposeObject3D`).
- **Calidades:**

  | Calidad | DPR máx. | Antialias | Profundidad | Movimiento |
  |---|---|---|---|---|
  | High | 2 | sí | sí | completo |
  | Medium | 1,5 | sí | sí | sin balanceo |
  | Low / movimiento reducido | 1 | no | no | solo parpadeo y labios |

- **Una sola escena 3D a la vez:** las miniaturas, tarjetas y el menú siempre usan SVG.
- **Modelos:** `public/models/<id>.glb`. Hoy solo Sofía, y **provisional** (`AVATAR_ASSET_REPORT.md`). Para sustituirlo basta un archivo con los nombres exactos de `REQUIRED_MORPH_TARGETS` y `REQUIRED_CLIPS` (lo validan los tests).
- **Avatar Lab** (`features/avatar-lab`), solo con `import.meta.env.DEV`: no llega a producción.

## Privacidad de las demos (0.2.0)

- `origin: 'demo'` es inmutable: el store ignora `addMessage` y `updateMessage` sobre ellas.
- El motor nunca continúa una demo: crea una conversación de usuario con `decidePersistence()`.
- `persistableConversations()` solo deja salir de una demo sus mensajes `demo_*` originales.
- `services/activity`: las salas registran su cancelación y `wipeAllData()` las detiene todas antes de borrar.

## Estudio de personajes (0.2.1)

- `features/characters/characterOptions.ts`: catálogo (paletas, peinados, prendas, rasgos) y reglas puras: `validateName`, `sanitizeName`, `randomizeAppearance`, `normalizeCharacter`, `characterToAssistant`.
- `characterToAssistant()` produce un `AssistantConfig` con el `id`, protocolo y `sensitiveDomain` del rol base, y solo cambia nombre, aspecto, color y personalidad. Sin `avatar.model`: nunca entra en el 3D.
- `stores/characterStore.ts`: clave `teraph:characters`; `merge` valida cada entrada al rehidratar; `wipeAllData()` lo reinicia.

## Sistema emocional

```
texto del usuario ──► EmotionAnalyzer.analyze() ──► { userEmotion, avatarEmotion, intensity }
 (borrador o mensaje)      (services/emotion)               │
                                                            ▼
                          sessionStore: emotion · emotionIntensity · reactionId
                                                            │
                                                            ▼
                     AvatarEngine: intensidad × expressiveness del especialista
                                                            │
                                                            ▼
                     SvgAvatar: mezcla la emoción con la expresión del estado
```

- **El avatar no imita, responde:** tristeza → empatía · ansiedad → preocupación · enfado → calma · alegría → calidez · duda → interés · urgencia → seriedad.
- **Mientras escribes** (con 350 ms de espera) el avatar pasa a «atento» y reacciona si detecta una emoción. Al enviar, la emoción se mantiene durante Pensando y Hablando y vuelve a neutral unos 9 s después.
- En **Error** manda la expresión del estado. En **Pensando** la emoción pesa al 70 % y no mueve la mirada.
- Un cambio de emoción relevante incrementa `reactionId`, lo que dispara un **asentimiento** breve.
- **Futuro:** `EmotionAnalyzer` es una interfaz. Con IA real, la emoción podrá venir del propio modelo (`AIResponse.meta.emotion`) y en 3D se traducirá a *morph targets* faciales.
- **0.1.2:**
  - `analyze(text, { model })` combina la lectura local con la del modelo (`combineWithModel`). Cada lectura lleva `confidence`, `source` y `secondary`.
  - El léxico maneja doble negación, «ni…ni», «sin», contraste («pero/aunque»), modismos y expresiones coloquiales.
  - **No es diagnóstico ni mecanismo de seguridad** (para eso está `services/safety`).
- **Hacia 3D:** el estado facial vive en `features/avatars/expression.ts`, independiente del renderizador, y `rig/blendshapes.ts` lo traduce a blendshapes ARKit y visemas. Ver [AVATAR_SPECIFICATION.md](AVATAR_SPECIFICATION.md).

## Estrategia de adaptación móvil

| Hoy (desktop) | Móvil (fase futura) | Qué lo permite |
|---|---|---|
| Sidebar | Navegación inferior | `NAV_ITEMS` compartido y `BottomNav` ya implementado (< 760 px) |
| ChatPanel lateral redimensionable | Pantalla o hoja desplegable | `ChatPanel` recibe el motor por props y ya tiene `variant: 'side' \| 'sheet'` |
| Avatar en escenario | Avatar a pantalla completa | `AvatarEngine` ocupa el 100 % de su contenedor |
| Controles con ratón | Gestos táctiles | Botones grandes (`size="xl"`); la lógica está en el motor, no en los eventos |
| Calidad configurable | Calidad según el dispositivo | `AnimationQuality` + `prefers-reduced-motion` |
| Adaptadores web | Adaptadores Capacitor | `PlatformServices` |

Empaquetado previsto: PWA primero y después Capacitor (iOS/Android) sobre el mismo código.

## Decisiones técnicas

- **Tailwind v4 con `@theme`**: los tokens de diseño viven en CSS y los temas sobrescriben variables. No hay archivo de configuración de JavaScript.
- **Zustand** con `persist` sobre el adaptador de plataforma: estado global sin boilerplate y fácil de mover a Supabase.
- **Motion** para transiciones y animación de rutas SVG (cejas, boca). Las animaciones en bucle (respiración, parpadeo) usan **CSS**, que es más barato.
- **Fuente Inter empaquetada** (`@fontsource-variable/inter`): sin peticiones a terceros.
- **Carga diferida** de cada pantalla y separación de librerías (`react`, `motion`, `vendor`) en el build.
- **Tests con Vitest.** En Windows, `npm test` usa `scripts/run-tests.mjs` para normalizar la letra de unidad: con `c:\` en minúscula, Vitest carga módulos duplicados.

## Calidad y pruebas (0.1.2)

| Capa | Herramienta | Alcance |
|---|---|---|
| Tipos | `tsc` 7 (estricto, `noUncheckedIndexedAccess`) | Todo `src` |
| Lint | ESLint 10 + `typescript-eslint` + `react-hooks` (`--max-warnings=0`) | `src`, `e2e` y configuraciones |
| Formato | Prettier | Todo el código |
| Unitarios y componentes | Vitest 5 + Testing Library + jsdom | 11 archivos y 139 tests (0.2.0) |
| E2E | Playwright (Chrome local, `channel: 'chrome'`) | Flujos, privacidad con recarga, teclado, reducir movimiento, 3D (WebGL), fallback y Lab: 24 pruebas |
| Accesibilidad | `@axe-core/playwright` (WCAG 2.1 A/AA) | 10 pantallas (incluidos el Lab y la sala 3D) × tema oscuro y claro |
| Tipos de los tests | `tsconfig.test.json` | Los tipos de Node solo existen en `src/tests` |

**ESLint aislado en `tools/lint/`:** `typescript-eslint` aún no admite TypeScript 7 (la versión nativa no expone la API JS). Por eso ESLint tiene su propio `node_modules` con TypeScript 6, **solo para analizar** el código; la comprobación de tipos la sigue haciendo `tsc` 7. Se instala con `npm run lint:setup` y se unificará cuando haya compatibilidad.

**Requisito de Node** (calculado sobre las dependencias instaladas): `^22.22.0 || ^24.0.0 || >=26.0.0`.
