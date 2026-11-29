# JARVIS_REVIEW_0.2 — TERAPH Desktop 0.2.0

> Fase: **motor de avatares 3D y prototipo de Sofía**, tras la segunda auditoría JARVIS (87/100).
> Coste: **0 €**. Sin OpenAI. Sin los otros cinco avatares 3D. Sin servicios externos.
> Rama: `dev/0.2` (desde `main` = `v0.1.2`). Fecha: 2026-11-28.

## Resumen

| Área | Resultado |
|---|---|
| Corrección de privacidad (demo) | **Confirmado y corregido.** Las demos son inmutables en tres capas (motor, store y puerta de disco). El borrado total cancela respuestas y audio en curso. 6 tests unitarios + 1 E2E que primero **reproducían** el fallo |
| Motor 3D | `ThreeAvatar` (Three.js 0.187 + React Three Fiber 9.8, **sin Drei**), integrado en `AvatarEngine` con carga diferida y fallback automático al SVG |
| Sofía | **Modelo provisional procedural** (GLB original, 899 KB, 20.964 triángulos, 41 morph targets, 8 clips, 9 huesos, torso con skinning). Marcado como provisional en todas partes |
| Avatar Lab | Pantalla solo de desarrollo con todos los controles pedidos y métricas de `renderer.info` |
| Rendimiento | Calidades High/Medium/Low, límite de DPR, pausa con la pestaña oculta, liberación de recursos, bajada automática de calidad, fallback sin WebGL y movimiento reducido |
| Carga | Three.js **fuera de la carga inicial**: solo `import()` diferido al mostrar un avatar 3D |
| Pruebas | **139/139** unitarios y de componentes (antes 108) · **44/44** E2E (antes 28) · WebGL, accesibilidad, privacidad y fallback cubiertos |

**Resultados reales** (registro completo en `review/0.2/checks.txt`):

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` (app + tests + node) | ✅ 0 errores |
| `npm run lint` (`--max-warnings=0`) | ✅ 0 errores, 0 avisos |
| `npm run format:check` | ✅ (la primera ejecución avisó en 2 `tsconfig` generados por script; corregido y repetido, consta en el registro) |
| `npm test` | ✅ **139/139** en 11 archivos |
| `npm run build` | ✅ sin avisos; ThreeAvatar **no** está en `index.html`; Avatar Lab **no** está en `dist/` |
| `npm run test:e2e` | ✅ **44/44** (12 flujos + 12 de 3D y privacidad + 20 de accesibilidad) |
| `npm audit` / `npm ls --all` | ✅ 0 vulnerabilidades / árbol coherente |

**FPS:** no se publican mediciones. Las métricas del Lab y de las capturas proceden de **Chrome headless con renderizado por software** y no representan hardware real (ver §11).

---

## 2. Corrección pendiente de privacidad

| Punto | Confirmado | Corrección | Archivo |
|---|---|---|---|
| `ensureConversation()` + `addMessage()` escribían mensajes reales en conversaciones `origin: 'demo'` | **Sí** (los 6 tests nuevos fallaban antes del arreglo) | `ensureConversation()` solo reutiliza conversaciones `origin === 'user'`. Si la abierta es demo, crea una **nueva** de usuario y le aplica `decidePersistence()` en el contexto actual (ámbito sensible o historial desactivado) | `useConversationEngine.ts` |
| Datos reales de especialistas sensibles bajo la categoría demo | Sí (consecuencia del anterior) | Imposible ahora: la conversación nueva de Sofía, Adrián o Elena es `temporary` | Ídem + `config/privacy.ts` |
| Protección en la capa de almacenamiento | — | (1) El store **rechaza** `addMessage` y `updateMessage` en demos. (2) `persistableConversations()` solo deja salir de una demo sus mensajes ficticios originales (`id` `demo_*`); cualquier otro se descarta | `conversationStore.ts` |
| Historial desactivado | Comprobado | Continuar una demo con el historial desactivado → conversación temporal; nada en disco | Test |
| El borrado total no invalidaba respuestas ni audio activos | **Sí** (el test fallaba: la respuesta seguía escribiendo) | Nuevo registro `services/activity`: cada sala registra su cancelación. `wipeAllData()` llama a `cancelAllActivity()` y `audioService.stopSpeaking()` **antes** de borrar | `services/activity`, `dataControl.ts`, motor |
| UX | — | Al abrir una demo, el chat muestra «Conversación de demostración (ficticia, solo lectura). Si escribes, se iniciará una conversación nueva tuya» | `ChatPanel.tsx` |

**Pruebas:**
- `src/tests/demoImmutability.test.tsx` (6): demo de Sofía → nueva temporal, sin rastro en disco; demo de Daniel → nueva persistente; historial desactivado; el store rechaza escrituras en demos; la puerta de disco filtra; el borrado total con una respuesta en curso no reescribe nada.
- E2E `avatar3d.spec.ts` › Privacidad: flujo real desde el historial, con recarga del navegador.

## 3. Control de versiones

| Acción | Estado |
|---|---|
| Identidad Git | Configurada **localmente** por el usuario en la fase anterior |
| `v0.1.1` y `v0.1.2` | Etiquetadas |
| Preservar 0.1.2 | `main` avanzado (*fast-forward*) hasta `v0.1.2`, sin reescribir historia |
| Rama de 0.2 | `dev/0.2` desde `main`; commit y etiqueta `v0.2.0` al cerrar la fase |

## 4. Especificaciones respetadas

- **`AVATAR_SPECIFICATION.md`:** contrato `AvatarRendererProps`, 41 morph targets, 8 clips, esqueleto, presupuestos, lip-sync por fases, carga diferida, fallback SVG, calidades y criterios de aceptación. Las desviaciones se señalan en §6 y en `AVATAR_ASSET_REPORT.md`.
- **`ARCHITECTURE.md`:** el motor 3D es un renderizador más detrás de `AvatarEngine`; la UI no cambió su contrato. `expression.ts` y `rig/blendshapes.ts` (0.1.2) se reutilizan sin reescribirlos.
- **`docs/BACKEND_CONTRACT.md` y `PROJECT_CONTEXT.md`:** sin OpenAI, sin coste y con el analizador emocional limitado a la expresividad.

## 5. Motor tridimensional

`src/features/avatars/three/ThreeAvatar.tsx` (cargado con `React.lazy` desde `AvatarEngine`):

| Característica | Implementación |
|---|---|
| Carga GLB/GLTF | `useLoader(GLTFLoader)` + `SkeletonUtils.clone` (copia propia con esqueleto) |
| Animaciones esqueléticas | `AnimationMixer`: `idle_breathe` de base y capa **aditiva** por estado (`makeClipAdditive`) con fundido de 0,35 s; `nod_small` en cada reacción |
| Morph targets | Se aplican por nombre a todas las mallas que los declaren |
| Interpolación de expresiones | `dampValue`/`dampSigned`: amortiguación exponencial por vida media, **independiente del framerate**; boca 50 ms, expresión 220 ms, cabeza 350 ms |
| Control de mirada | Huesos `LeftEye`/`RightEye` + micro-sacádicos; en *thinking* mira arriba |
| Parpadeo procedural | `BlinkController` (3–6 s, ~120 ms) |
| Respiración | Clip `idle_breathe` (Spine2 y Spine1) |
| Movimiento de cabeza | Capa aditiva amortiguada (inclinación y asentimiento de la emoción) + balanceo leve en High |
| Labios provisionales | `VisemeScheduler` + `textToVisemes()` (~12 visemas/s con fundido); respaldo `mouthOpen` |
| Cámara | Busto / primer plano con transición suave; en el Lab, distancia, altura y giro |
| Iluminación | Hemisférica + 3 direccionales (clave cálida, contraluz lavanda, relleno); 3 preajustes; sin sombras |
| Fondo transparente | `alpha: true`, `setClearColor(0, 0)`, sobre `EnvironmentScene` 2D |
| Carga diferida | El chunk `ThreeAvatar` (~260 KB gzip) solo se pide con `import()` |
| Fallback SVG | Sin WebGL → SVG. Error de carga o render → `ThreeErrorBoundary` → SVG. Contexto perdido (con el lienzo aún montado) → SVG. Mientras carga, el SVG se ve y se funde al estar listo el 3D |
| SVG conservado | Sí: miniaturas, tarjetas y los otros cinco especialistas lo siguen usando |

**Bug encontrado y corregido durante las pruebas:** al cambiar a calidad Low el lienzo se recrea y React Three Fiber destruye a propósito el contexto WebGL antiguo. El detector de «contexto perdido» lo tomaba por un fallo y bajaba al SVG para siempre. Ahora solo cuenta como fallo si el lienzo sigue en la página (`canvas.isConnected`). Lo cubre un E2E.

## 6. Primer personaje: Sofía

- **Blender no está instalado**, así que, tal como permitía la fase, se implementó un **modelo procedural provisional** generado por código (`scripts/avatar/build-sofia-placeholder.mjs`). Es original, sin recursos de terceros, y tiene licencia TERAPH.
- Cumple los requisitos técnicos medibles (tamaño, triángulos, 41 morph targets, 8 clips, esqueleto y skinning) y la paleta. **No** cumple la calidad de «animación 3D contemporánea»: no se presenta como definitivo y se marca como provisional en el GLB, en la configuración, en la sala y en el Lab.
- **Qué falta y quién lo hace:** `AVATAR_ASSET_REPORT.md` §6 (9 tareas para un artista 3D con Blender). El reemplazo es un archivo; el motor no cambia.

## 7. Entorno tridimensional

Se conserva `EnvironmentScene` (2D, motivo «sala de calma»: lámpara cálida, arco y tonos lavanda) como fondo, por eficiencia. En 3D se añaden:
- luz cálida y relleno suave;
- cinco esferas desenfocadas (*bokeh*) lavanda y ámbar al fondo, que dan **profundidad** (desactivadas en Low).

La cámara se centra en rostro y torso. Prioridad: el personaje.

## 8. Estados y expresiones

`resolveExpression(state, emotion, intensity × expresividad)` → `expressionToBlendshapes()` → pesos amortiguados por fotograma. Se mantienen las reglas de 0.1.x:
- emociones discretas («sutil» = ×0,75);
- en *error* manda el estado;
- en *thinking* la emoción no mueve la mirada.

Cada estado añade su capa de animación (`listen_lean`, `think_look`, `talk_gesture_a/b/c`, `concern_settle`). El analizador emocional sigue siendo **solo para expresividad**. Lo comprueban los tests de transición e interpolación y los E2E de estado.

## 9. Movimiento labial

- Primera aproximación con `textToVisemes()` sobre el texto en streaming (`VisemeScheduler`), respetando los 15 visemas de la especificación.
- **No hay sincronización con audio**, y así se indica en el panel de depuración, en el Lab y en la documentación.
- **Modo de depuración** (`?avatarDebug=1` en la sala o panel del Lab): visema activo y peso, `mouthOpen`/`jawOpen`, estado, emoción e intensidad, animaciones activas, perfil de movimiento, calidad/DPR, FPS/ms, *draw calls*, triángulos y pausa.

## 10. Avatar Lab

`/lab/avatares`, **solo en desarrollo** (verificado: 0 archivos en `dist/`). Incluye todos los controles pedidos: personaje, estado, emoción e intensidad, animaciones, parpadeo, visemas (manual y por frase), iluminación, cámara, calidad, activar o desactivar 3D, comparar SVG y 3D, simular fallo de carga y movimiento reducido. Muestra métricas de `renderer.info`. Ver `AVATAR_LAB_GUIDE.md`.

## 11. Rendimiento y compatibilidad móvil

| Requisito | Implementación | Verificación |
|---|---|---|
| High / Medium / Low | `QUALITY_PROFILES` (DPR máx. 2 / 1,5 / 1; antialias; profundidad) | Unitario + E2E «Low → DPR 1» |
| Límite de resolución | `clampDpr()` | Unitario |
| Pausa con pestaña oculta | `usePageVisible()` → `frameloop="never"` | Unitario (jsdom) |
| Gestión de recursos WebGL | `disposeObject3D()` (geometrías, materiales y texturas, una vez cada uno) + `useLoader.clear`; R3F libera el contexto al desmontar | Unitario + E2E «al salir de la sala hay 0 lienzos» |
| Bajada de calidad por rendimiento | `FpsGovernor` (< 45 FPS en High / < 40 en Medium durante 3 s → baja un nivel; nunca sube sola) | Unitario. Además se **activó solo** durante las capturas headless de la comparación SVG/3D (captura 16), lo que demuestra que funciona. No es una medida de hardware real |
| Sin WebGL | `detectWebGL()` → SVG | Componente (jsdom sin WebGL) |
| Movimiento reducido | `motionProfile()` → solo parpadeo y labios; respeta `prefers-reduced-motion` y el ajuste de la app | Unitario + E2E |
| Nunca seis escenas 3D | 3D solo en avatares grandes (sala, perfil, Lab); miniaturas y tarjetas siempre en SVG | E2E «1 lienzo en la sala» |
| Reutilización móvil | Mismo GLB y mismo motor (WebGL en Capacitor); `ThreeAvatar` no depende del layout | Diseño |

**FPS:** las cifras visibles en las capturas (≈ 51–61 FPS) se midieron en **Chrome headless con SwiftShader (CPU)** a 1920×1080. **No son representativas** y no se presentan como resultado. La medición en hardware real queda como tarea manual (`AVATAR_LAB_GUIDE.md`, «Métricas»).

## 12. Pruebas añadidas

| Tema pedido | Dónde |
|---|---|
| Conversión demo → usuario | `demoImmutability.test.tsx` (3) + E2E |
| Privacidad de especialistas sensibles | `demoImmutability.test.tsx`, `privacy.test.ts` + E2E |
| Carga y fallo de modelos 3D | `glbAsset.test.ts` (7) + E2E «fallo de carga → SVG → vuelve el 3D» |
| Transiciones de estados | `avatar3dLogic.test.ts` (máquina de estados) + E2E de estado y animación |
| Interpolación de expresiones | `avatar3dLogic.test.ts` (convergencia, framerate, vida media y suavidad de las transiciones emocionales) |
| Fallback SVG | `avatar3dComponents.test.tsx` (sin WebGL, miniaturas, sin modelo, error boundary) + E2E |
| Liberación de recursos | `avatar3dLogic.test.ts` (dispose) + E2E (0 lienzos al salir) |
| Navegación | E2E sala → inicio; Lab |
| Accesibilidad | axe en Lab y en la sala con Sofía 3D, en ambos temas (20 escaneos) |
| Reducción de movimiento | Unitario (`motionProfile`) + E2E Lab |

**Reparto de los 139 tests unitarios:** emotionAdvanced 46 · avatar3dLogic 19 · emotion 14 · privacy 12 · mockProvider 9 · glbAsset 7 · avatarRig 7 · components 7 · conversationEngine 7 · demoImmutability 6 · avatar3dComponents 5.

**Problemas de accesibilidad encontrados por axe en esta fase y corregidos:** el contraste del enlace «Avatar Lab · dev» en el tema claro y el de los chips activos del Lab.

## 13. Entrega

| Pedido | Ubicación |
|---|---|
| Versión 0.2.0 | `package.json`, `APP_VERSION` |
| AVATAR_LAB_GUIDE.md | raíz |
| AVATAR_ASSET_REPORT.md | raíz |
| JARVIS_REVIEW_0.2.md | este archivo |
| Capturas del laboratorio | `review/0.2/screenshots/07…19` |
| Capturas de Sofía en los estados | `review/0.2/screenshots/01…06` (idle, listening, thinking, speaking, error, depuración) |
| Privacidad (demo solo lectura) | `review/0.2/screenshots/20` |
| Registro de pruebas | `review/0.2/checks.txt` |
| ROADMAP y CHANGELOG | actualizados |
| ZIP | `TERAPH_0.2_REVIEW.zip` (junto a la carpeta del proyecto) |

## Archivos modificados (respecto a v0.1.2)

63 archivos (+3.651 / −67), sin contar las capturas.

- **Nuevos:**
  - Motor 3D: `src/features/avatars/three/{ThreeAvatar, AvatarDebugOverlay, animationPlan, avatarDebugStore, blink, expressionDamping, gaze, hooks, quality, resources, visemeScheduler}`.
  - Lab y servicios: `src/features/avatar-lab/AvatarLabPage.tsx`, `src/services/activity/index.ts`.
  - Modelo: `scripts/avatar/build-sofia-placeholder.mjs`, `public/models/sofia.glb`.
  - Tests y configuración: `src/tests/{avatar3dLogic, avatar3dComponents, glbAsset, demoImmutability}`, `e2e/avatar3d.spec.ts`, `tsconfig.test.json`.
  - Documentación y registro: `AVATAR_LAB_GUIDE.md`, `AVATAR_ASSET_REPORT.md`, `review/0.2/*`.
- **Modificados:**
  - Avatares y sala: `AvatarEngine.tsx`, `ConversationRoomPage.tsx`, `ChatPanel.tsx`.
  - Motor y estado: `useConversationEngine.ts`, `conversationStore.ts`, `dataControl.ts`, `settingsStore.ts`.
  - Interfaz y rutas: `SettingsPage.tsx`, `Sidebar.tsx`, `router.tsx`.
  - Configuración y tipos: `config/assistants.ts`, `core/types/assistant.ts`, `core/constants`.
  - Build, pruebas y dependencias: `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `e2e/a11y.spec.ts`, `package.json`, `package-lock.json`.

**Dependencias nuevas:** `three@0.187.0`, `@react-three/fiber@9.8.2` y `@types/three@0.187.0` (desarrollo). No se actualizó ninguna existente.

## Limitaciones pendientes (honestas)

1. **El modelo de Sofía es provisional y procedural**, sin la calidad artística pedida. Se necesita un artista 3D (`AVATAR_ASSET_REPORT.md` §6).
2. **Sin LOD1/LOD2 ni texturas KTX2**: el modelo provisional no tiene texturas y la calidad Low reduce el render y el movimiento, no la malla.
3. **glTF Validator de Khronos no ejecutado**: se valida cargando el GLB con `GLTFLoader` en los tests.
4. **Labios no sincronizados con audio**: es una aproximación desde el texto (fase 04: visemas temporizados del motor de voz).
5. **FPS en hardware real sin medir**: solo hay cifras de headless, no representativas.
6. **Sin gestos de manos**: el modelo es un busto.
7. **Avisos de consola de terceros:** `THREE.Clock` obsoleto (interno de React Three Fiber 9.8; no afecta) y, solo en la prueba de «fallo simulado», el error esperado de carga del GLB inexistente.
8. Lo pendiente de 0.1.2 (detector de riesgo solo de cliente, sin prueba manual con lector de pantalla, E2E solo en Chrome, sin CI) sigue igual.

**No se avanza a la siguiente fase sin autorización.**
