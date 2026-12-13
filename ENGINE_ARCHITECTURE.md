# ENGINE_ARCHITECTURE — TERAPH 3D ENGINE (0.2.2)

El motor 3D convierte el estado de la conversación (estado, emoción, texto que se dice) en un personaje animado. Está dividido en dos capas:

1. **Un núcleo sin React ni DOM** (solo three.js). Se puede reutilizar en una PWA o en Capacitor y se prueba en Node sin WebGL.
2. **Una capa React Three Fiber** que dibuja ese núcleo en un `<canvas>`.

La aplicación sigue usando un único punto de entrada: **`AvatarEngine`**.

## 1. Mapa de módulos

Carpeta `src/features/avatars/engine/`:

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `types.ts` | Contratos: `AvatarDefinition`, `EngineInput`, `MotionFlags`, `EngineOverrides`, `ControllerFrame` | — |
| `avatarRegistry.ts` | Registro central de avatares (Sofía) y validación de definiciones. Mapeo automático de huesos (`autoBoneMap`) y morphs (`autoMorphMap`) para modelos ajenos | types |
| `modelValidation.ts` | Validación **previa al parseo** de GLB/GLTF: formato, versión, URIs externas, extensiones y límites. Lista blanca de URLs | — |
| `AssetManager.ts` | Descarga (mismo origen o `blob:`), parseo con `GLTFLoader` y un `LoadingManager` que bloquea URLs externas. Calcula estadísticas exactas. Caché con contador de referencias y liberación de GPU | three, modelValidation, resources |
| `AvatarController.ts` | **Núcleo.** Compone los controladores sobre una escena. `update(dt, input, motion, overrides, cámara)`. También `cancelSpeech()`, `playVisemeTimeline()`, `reset()` y `dispose()` | todos los controladores |
| `AnimationController.ts` | Máquina de estados sobre `AnimationMixer`: base en bucle + clip de estado **aditivo** con fundido de 0,35 s, asentimiento, reproducción manual, pausa y velocidad | three |
| `EmotionClipController.ts` | Clips emocionales del modelo (`emotion_*`): los **muestrea** sin pasar por el mixer, usa cabeza, cuello y pecho más los canales expresivos, e ignora los reservados (parpadeo, mirada, visemas y mandíbula al hablar). Peso amortiguado por emoción: transiciones, intensidad y vuelta a neutral (0.2.4) | three, damping |
| `ExpressionController.ts` | Pesos de morph targets: estado + emoción → objetivo → overrides → amortiguación → mapeo al modelo. Ignora los canales que faltan | expression, rig/blendshapes, damping |
| `VisemeController.ts` | Visemas desde texto, **secuencias temporizadas** (interfaz para la voz futura) o selección manual. Articulación, mandíbula y cancelación inmediata | visemeScheduler |
| `BlinkController.ts` | Parpadeo procedural (3–6 s, 120 ms) y parpadeo forzado | — |
| `BreathingController.ts` | Respiración procedural de pecho y columna para modelos **sin** clip de respiración | — |
| `GazeController.ts` | Mirada expresiva + micro-sacádicos + orientación hacia la cámara (el usuario), limitada. Usa los huesos de los ojos o, si no existen, los morphs `eyeLook*` | — |
| `CameraController.ts` | Cuatro encuadres (primer plano, plano medio, americano, cuerpo completo) calculados con las **medidas reales** del modelo. Órbita de inspección, zoom, adaptación a formato vertical y aplicación amortiguada | three |
| `LightingController.ts` | Cuatro esquemas de tres puntos (principal, relleno, contraluz) + ambiental. Exposición y sombras según la calidad | — |
| `EnvironmentController.tsx` | Escenarios intercambiables: `none` (fondo 2D/transparente) y `consultation` (consulta provisional de Sofía) | R3F |
| `PerformanceController.ts` | Perfiles de calidad, DPR, perfil de movimiento, `FpsMeter`, `FpsGovernor` (solo baja de nivel) y decisión **auto / 3D / SVG** | — |
| `resources.ts` | Detección de WebGL, `disposeObject3D` y estimación de memoria de GPU | three |
| `AvatarErrorBoundary.tsx` | Cualquier error del 3D → aviso al `AvatarEngine` → SVG | React |
| `AvatarRenderer.tsx` | Capa R3F: lienzo, exposición/fondo, luces, escenario, cuadrícula, modelo y telemetría. Se carga **en diferido** | todo lo anterior |
| `engineStore.ts` | Controles del Avatar Studio y telemetría del motor (Zustand). El motor los lee con `getState()` en cada fotograma, sin renders de React | zustand |
| `AvatarDebugOverlay.tsx` | Panel de depuración de la sala (`?avatarDebug=1`) | engineStore |
| `hooks.ts` | `usePageVisible`, `usePrefersReducedMotion` | React |

La lógica común con el avatar SVG no cambia de sitio:

- `features/avatars/expression.ts`: `resolveExpression`.
- `features/avatars/rig/blendshapes.ts`: `expressionToBlendshapes`, `textToVisemes` y `REQUIRED_MORPH_TARGETS`.

## 2. Flujo de un fotograma

```
Conversación (motor de conversación) ──► AvatarEngine
   state · emotion · intensity · speech · mouthOpen · reactionId
                     │  ¿3D?  canUseThree() = preferencia (auto/3D/SVG) + WebGL + modelo + sin fallo
                     ▼
            AvatarRenderer (R3F, carga diferida)
                     │  use(assetManager.get(url))  → Suspense / ErrorBoundary
                     ▼
            AvatarController.update(dt, input, motion, overrides, cámara)
   1. AnimationController   base + clip de estado (aditivo, fundido 0,35 s) + asentimiento
   2. ExpressionController  objetivo de pesos ARKit (emoción discreta)
   2b. EmotionClipController clips emocionales (si existen): cara = base·(1−peso) + clip; cabeza/pecho aditivos
   3. VisemeController      visema + mandíbula (texto | secuencia | manual)
   4. overrides del Studio  pesos fijados a mano
   5. amortiguación         vidas medias: expresión 0,22 s · boca 0,05 s · cabeza 0,35 s
      + BlinkController
   6. GazeController        huesos de los ojos o morphs eyeLook*
   7. cabeza aditiva        inclinación/asentimiento por emoción + balanceo
      + BreathingController si no hay clip de respiración
                     ▼
   CameraController (encuadre)  ·  PerformanceController (FPS, bajada de calidad)  ·  telemetría (~4 Hz)
```

## 3. Registro de avatares

Un personaje se describe con datos (`AvatarDefinition`):

- `id`, `label` y `status` (`placeholder` | `final` | `imported`).
- `model`: url, formato y tamaño.
- `transform`: escala, posición y rotación.
- `animations`: papeles → nombres de clip (`base`, `listen`, `think`, `talk[]`, `nod`, `error`).
- `bones`: `head`, `neck`, `spine`, `chest`, `leftEye`, `rightEye`, `jaw`.
- `expressionMap` y `visemeMap`: nombre canónico → nombre en el modelo.
- `camera`, `lighting`, `environment`, `quality` (por defecto y máxima).
- `fallback: { renderer: 'svg' }` y `license`.

**Añadir un personaje = registrar una definición** (`registerAvatar`). La lógica del motor no cambia. Lo que falte se resuelve así:

- **Huesos:** `autoBoneMap` reconoce las convenciones de Mixamo (`mixamorig:Head`), Blender (`eye.L`), etc. Sin hueso, esa capa no se anima.
- **Clips:** `inferAnimationRoles` deduce los papeles a partir de los nombres. Sin clip de respiración, se usa la respiración procedural.
- **Morph targets:** `autoMorphMap` ignora mayúsculas, guiones bajos y prefijos (`blendShape1.`). Los que no existen se ignoran sin error y se listan en `missingMorphs`.

## 4. Robustez

| Situación | Comportamiento |
|---|---|
| Sin WebGL, o «auto» en un equipo modesto | SVG directamente; three.js ni se descarga |
| Modelo que no carga (404 o HTML) | El error queda **en caché** (sin reintentos en bucle). Fallback SVG. Solo se reintenta de forma explícita (`clearFailed`) |
| Modelo inválido o importación maliciosa | Se rechaza antes del parseo con un motivo legible |
| Error durante el render | `AvatarErrorBoundary` → SVG |
| Modelo principal que no carga y con `fallback.modelId` | Se prueba el modelo de respaldo (Sofía V3 → V2); si también falla, SVG (0.2.4) |
| Pérdida del contexto WebGL | Evento `webglcontextlost` → SVG directamente (fallo «fatal»: no se prueba otro modelo). Los cierres intencionados de R3F se ignoran (`canvas.isConnected`) |
| Cancelar una respuesta | `cancelSpeech()` cierra la boca en el siguiente fotograma, sin amortiguar |
| Estado de error | Clip `concern_settle`; `reset()` vuelve a pose y cara neutras |
| Salir de la sala o cambiar de modelo | `AvatarController.dispose()` + `AssetManager.release()` → `disposeObject3D` tras 1,5 s sin uso (margen para StrictMode y cambios de calidad) |
| Pestaña oculta | `frameloop="never"`: no se dibuja nada |

## 5. Rendimiento y calidad

| Calidad | DPR máx. | Antialias | Sombras | Contraluz | Movimiento |
|---|---|---|---|---|---|
| High | 2 | sí | PCF 1024 px, radio 4 | sí | completo + balanceo idle |
| Medium | 1,5 | sí | PCF 512 px | sí | completo |
| Low | 1 | no | no | no | solo parpadeo, labios y mirada |
| Movimiento reducido | — | — | — | — | solo parpadeo y labios |

- `FpsGovernor`: si la media baja de 45 FPS (High) o 40 FPS (Medium) durante 3 s, baja un nivel. Nunca sube solo.
- **Nunca más de un lienzo 3D**: las miniaturas, las tarjetas y el menú son siempre SVG (`decorative`).
- three.js va en un chunk aparte (`AvatarRenderer`). `scripts/verify-build.mjs` comprueba en cada `npm run check` que no se precarga.

Detalle y mediciones en [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## 6. Preparación para móvil

- El núcleo no usa APIs de escritorio: el tiempo llega por `update(dt)` y la cámara se calcula con el `aspect` del lienzo (en vertical se aleja para que quepa el ancho).
- La órbita del Studio usa *Pointer Events*, que sirven para ratón y táctil (`touch-none` en el visor).
- `chooseRenderer('auto')` tiene en cuenta WebGL2, núcleos, memoria y ahorro de datos.
- Las calidades Low y Medium, y el movimiento reducido, están pensados para dispositivos modestos.
- **No se ha desarrollado ni probado la versión móvil** (fuera del alcance de esta fase).

## 7. Integración con TERAPH

- `AvatarEngine` sigue siendo la fachada. Nuevas props: `renderer: 'svg' | 'three' | 'auto'`, `environment`, `definition`, `studio` y `onRendererChange`.
- **Configuración → Avatares:**
  - «Tipo de avatar»: Automático / 3D / 2D (la migración v2→v3 convierte el antiguo «3D desactivado» en «2D»).
  - «Escenario 3D (experimental)»: muestra la consulta de Sofía en lugar del fondo 2D.
- Sofía usa el 3D experimental; los otros cinco especialistas siguen en SVG porque no tienen definición en el registro.
- Historial, privacidad, navegación, temas y motor de conversación no cambian.

## 8. Pruebas

| Archivo | Qué cubre |
|---|---|
| `src/tests/engine.test.ts` (41) | Carga y estadísticas del GLB real; modelos inválidos e importación maliciosa; límites; caché, referencias, liberación de GPU y fallos sin bucle; estados → clips; interpolación; visemas, secuencias, cancelación y articulación; overrides; `reset` y `dispose`; mirada hacia la cámara; modelos sin morphs, huesos o clips; mapeo automático; respiración procedural; encuadres; luces; auto/3D/SVG; registro; migración de ajustes |
| `src/tests/avatar3dLogic.test.ts`, `avatar3dComponents.test.tsx`, `glbAsset.test.ts` | Lógica pura heredada (amortiguación, parpadeo, visemas, calidad), componentes y presupuesto del GLB |
| `e2e/avatar3d.spec.ts` (18) | Sala 3D (un lienzo, liberación, SVG para los demás, 2D desde Configuración, escenario 3D, estados en vivo). Studio: inspección, estados, expresiones, visemas, clips, pausa, velocidad, cámara, luz, wireframe, importación válida y maliciosa **sin peticiones de red**, fallo de carga, **pérdida real de contexto WebGL**, Low, comparar, exportar JSON y redirección del Lab |
| `e2e/a11y.spec.ts` | axe WCAG 2.1 AA en todas las rutas (Studio incluido), en tema claro y oscuro |
| `scripts/verify-build.mjs` | El Studio no está en `dist/`; three.js no se precarga ni se importa de forma estática desde páginas sin 3D |

**Lo que no se puede probar aquí:**

- Rendimiento en un portátil medio o en un móvil.
- Calidad visual subjetiva.
- Precisión fonética: no hay audio.
