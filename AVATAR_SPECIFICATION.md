# AVATAR_SPECIFICATION — Avatares 3D de TERAPH

> Estado (TERAPH 0.2.2): **TERAPH 3D ENGINE modular** (`src/features/avatars/engine/`, ver [ENGINE_ARCHITECTURE.md](ENGINE_ARCHITECTURE.md)) y Sofía con un **modelo provisional** que cumple los nombres y presupuestos técnicos, pero no la calidad artística. Ver [AVATAR_ASSET_REPORT.md](AVATAR_ASSET_REPORT.md), [MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md) y [AVATAR_STUDIO_GUIDE.md](AVATAR_STUDIO_GUIDE.md).
> Primer personaje: **Sofía** (apoyo emocional).
> Restricciones: modelos **originales**, **estilizados (no hiperrealistas)**, **renderizados en el dispositivo**, **0 €** (sin servicios de pago ni renderizado en servidor).

## 1. Objetivo

Sustituir el avatar SVG por un personaje 3D que **no cambie la interfaz**:

- La UI ya habla con `AvatarEngine` (`src/features/avatars/AvatarEngine.tsx`).
- El nuevo `ThreeAvatar` se registrará en `RENDERERS.three` y recibirá las mismas `AvatarRendererProps`:

| Prop | Tipo | Uso en 3D |
|---|---|---|
| `assistant` | `AssistantConfig` | `assistant.avatar.model.url` → GLB; colores de respaldo |
| `state` | `idle \| listening \| thinking \| speaking \| error` | Máquina de estados de animación (§6) |
| `emotion` + `emotionIntensity` | `AvatarEmotion`, 0..1 | Capa de expresión facial (§5) |
| `mouthOpen` | 0..1 | Respaldo de lip-sync sin visemas |
| `reactionId` | número | Micro-gesto de asentimiento cuando cambia |
| `quality` | `high \| medium \| low` | Presupuestos de render (§8) |
| `framing` | `portrait \| bust` | Encuadre de cámara (§7) |
| `decorative` | boolean | Miniaturas: sin 3D, se mantiene el SVG o un *sprite* prerenderizado |

**Ya preparado en código (0.1.2, sin dependencias 3D):**
- `src/features/avatars/expression.ts`: estado facial independiente del renderizador (`resolveExpression(state, emotion, intensity)`).
- `src/features/avatars/rig/blendshapes.ts`:
  - `REQUIRED_MORPH_TARGETS` (26 de expresión ARKit + 15 visemas);
  - `expressionToBlendshapes()` (pesos 0..1 y pose de cabeza);
  - `textToVisemes()` (español → visemas).
- Tests: `src/tests/avatarRig.test.ts`.

## 2. Dirección artística

| Aspecto | Requisito |
|---|---|
| Estilo | 3D estilizado, proporciones ligeramente expresivas (cabeza ≈ 1/6,5 de la altura), rasgos humanos y cálidos. Referencia de *tono*, no de copia: animación 3D contemporánea de calidad media-alta. **No hiperrealista** ni *uncanny*. |
| Coherencia | Los 6 personajes comparten topología base, escala, iluminación y lenguaje de materiales. Se diferencian por rostro, pelo, vestuario y color. |
| Sofía | Mujer adulta (~35 años), expresión serena y cercana. Pelo castaño largo ondulado, ojos marrón oscuro y piel clara cálida (paleta SVG: piel `#F1C9A8`/`#DDA987`, pelo `#4A2F27`). Cárdigan lavanda claro `#E9E2F7` sobre top `#A99BFF` y colgante sutil. Postura abierta, hombros relajados. |
| Entorno de Sofía | «Sala de calma»: luz cálida lateral (lámpara), tonos lavanda/ámbar suaves y fondo desenfocado. Puede seguir siendo 2D (`EnvironmentScene`) detrás del canvas transparente. |
| Prohibido | Recursos de terceros sin licencia compatible, parecido con personas reales o personajes existentes, rasgos sexualizados, uniformes oficiales (Héctor **no** lleva uniforme de policía). |
| Identificación IA | El personaje nunca simula ser humano: la UI mantiene «Asistente IA». |

## 3. Pipeline y herramientas (0 €)

- **Modelado, rig y animación:** Blender (gratuito).
- **Optimización:** `gltf-transform` (CLI gratuita): `weld`, `dedup`, `prune`, compresión **Meshopt**, texturas **KTX2/Basis**.
- **Validación:** glTF Validator (Khronos) sin errores.
- **Licencia:** modelos creados para TERAPH (propiedad del proyecto). Si se usa una base *open source*, debe ser CC0 o equivalente y documentarse en `public/models/LICENSES.md`.

## 4. Requisitos técnicos del modelo

| Elemento | Requisito |
|---|---|
| Formato | **GLB** (glTF 2.0 binario), un archivo por personaje: `public/models/sofia.glb` |
| Unidades / orientación | Metros, +Y arriba, mirando a +Z; origen entre los pies |
| Polígonos | `high` ≤ 40k triángulos · `medium` ≤ 20k (LOD1) · `low` ≤ 8k (LOD2) |
| Materiales | ≤ 4 (piel, pelo, ropa, ojos). PBR metallic-roughness. Sin transmisión ni *subsurface* costoso; piel con *fake SSS* por textura |
| Texturas | ≤ 2048² en *high*, 1024² en *medium/low*; KTX2. Presupuesto total ≤ 12 MB de GPU |
| Tamaño del archivo | ≤ 6 MB (*high*) · ≤ 2,5 MB (*low*) tras compresión |
| Esqueleto | Humanoide compatible con *retargeting*: `Hips, Spine, Spine1, Spine2, Neck, Head, LeftEye, RightEye, Jaw` + brazos y manos (dedos opcionales). ≤ 65 huesos. Influencias ≤ 4 por vértice |
| Pelo | *Cards* o malla con alpha-clip (sin simulación física en esta fase) |
| Ojos | Mallas separadas con hueso propio (`LeftEye`/`RightEye`) para la mirada |

## 5. Expresiones faciales, visemas y emociones

### 5.1 Morph targets obligatorios (nombres exactos)

**Expresión (26, subconjunto ARKit):**
`browInnerUp, browDownLeft, browDownRight, browOuterUpLeft, browOuterUpRight, eyeBlinkLeft, eyeBlinkRight, eyeSquintLeft, eyeSquintRight, eyeWideLeft, eyeWideRight, eyeLookUpLeft, eyeLookUpRight, eyeLookDownLeft, eyeLookDownRight, eyeLookInLeft, eyeLookOutRight, eyeLookOutLeft, eyeLookInRight, cheekSquintLeft, cheekSquintRight, mouthSmileLeft, mouthSmileRight, mouthFrownLeft, mouthFrownRight, jawOpen`

**Visemas (15, Oculus/Meta):**
`viseme_sil, viseme_PP, viseme_FF, viseme_TH, viseme_DD, viseme_kk, viseme_CH, viseme_SS, viseme_nn, viseme_RR, viseme_aa, viseme_E, viseme_I, viseme_O, viseme_U`

La lista canónica está en `REQUIRED_MORPH_TARGETS`. Un test de carga del GLB (fase 02) comprobará que existen todos.

### 5.2 De emoción a cara

```
state + emotion + intensity × expressiveness
        │  resolveExpression()            (ya existe)
        ▼
      Expr  ──► expressionToBlendshapes() ──► pesos ARKit + pose de cabeza   (ya existe)
                                                     │
                                  ThreeAvatar: amortiguado (lerp) por frame   (fase 02)
```

Reglas que se mantienen del SVG: **discreto** (intensidad «sutil» = 0,75), en **error** manda el estado y en **pensando** la emoción no mueve la mirada. El parpadeo es procedural (cada 3–6 s, `eyeBlink*` en 120 ms).

### 5.3 Lip-sync

| Fase | Fuente | Método |
|---|---|---|
| 02 (sin audio real) | Texto en streaming | `textToVisemes(chunk)` → cola de visemas a ~12 visemas/s con mezcla de 60 ms |
| 04 (voz real) | Audio TTS / Realtime | Visemas temporizados del motor de voz o análisis de amplitud (`AnalyserNode`) → `jawOpen` + visema dominante |
| Respaldo | `mouthOpen` 0..1 | `jawOpen = mouthOpen × 0,6` |

## 6. Animaciones esqueléticas y estados

| Clip (nombre en el GLB) | Duración | Bucle | Uso |
|---|---|---|---|
| `idle_breathe` | 4–6 s | sí | Respiración, micro-balanceo (base de todos los estados) |
| `listen_lean` | 1,5 s | sí | Inclinación hacia delante + ladeo (Listening) |
| `think_look` | 2–3 s | sí | Mirada arriba/lateral, mano a la barbilla opcional (Thinking) |
| `talk_gesture_a/b/c` | 2–4 s | aleatorio | Gestos de manos suaves mientras habla (Speaking) |
| `nod_small` | 0,9 s | no | Asentimiento (al cambiar `reactionId`) |
| `concern_settle` | 1,2 s | no | Transición a Error (postura recogida) |

Máquina de estados: `AnimationMixer` con *cross-fade* de 0,35 s. Capa superior (cuello/cabeza) aditiva para el ladeo de las emociones (`head.roll`, `head.nod`). La mirada (huesos de los ojos) sigue al usuario (centro de cámara) con *saccades* sutiles.

## 7. Integración técnica (fase 02)

- **Dependencias** (se instalarán solo con autorización): `three`, `@react-three/fiber`, `@react-three/drei` (solo `useGLTF`/`useAnimations`), `meshoptimizer` y transcodificador KTX2 local en `public/`.
- **Carga diferida:** `ThreeAvatar` en un `React.lazy` aparte. Mientras carga, o si falla, se muestra el **SVG actual** (degradación elegante).
- **Canvas:** fondo transparente sobre `EnvironmentScene`, `dpr={[1, 2]}`, `frameloop="always"` solo en la sala; miniaturas sin WebGL.
- **Cámara:** `bust` = plano medio (FOV 28°, a la altura de los ojos); `portrait` = primer plano.
- **Iluminación:** 1 luz direccional cálida + *hemisphere* + *environment* HDR pequeño (≤ 256 px) local. Sombras desactivadas en `medium/low`.
- **Precarga:** `useGLTF.preload` al entrar en el perfil del especialista.

## 8. Rendimiento y móviles

| Calidad | Objetivo | Ajustes |
|---|---|---|
| `high` | 60 fps en portátil medio (iGPU 2020+) | LOD0, sombras suaves, DPR ≤ 2 |
| `medium` | 60 fps en móvil gama media | LOD1, sin sombras, DPR ≤ 1,5 |
| `low` / `prefers-reduced-motion` | 30 fps o estático | LOD2, sin gestos ni balanceo, solo parpadeo y lip-sync |

- **Ajuste automático:** si la media es < 45 fps durante 3 s, se baja un nivel (y se avisa en Configuración).
- **Memoria:** se liberan geometrías y texturas al desmontar (`dispose`).
- **Ahorro:** se pausa el render con la pestaña oculta (`visibilitychange`).
- **Capacitor (iOS/Android):** mismo GLB; WebGL2 obligatorio y, si falla, SVG.

## 9. Criterios de aceptación de Sofía 3D

1. GLB válido (Khronos validator: 0 errores) dentro de los presupuestos del §4.
2. Contiene los 41 morph targets y los 6 clips con los nombres exactos.
3. Los 5 estados y las 8 emociones se distinguen visualmente y siguen siendo **discretos**.
4. Lip-sync legible con `textToVisemes` sobre las respuestas simuladas.
5. ≥ 55 fps en `high` en el equipo de referencia y ≥ 30 fps en `low`.
6. Si se desactiva WebGL, la sala funciona con el SVG sin errores.
7. Accesibilidad intacta: el canvas lleva `role="img"` y `aria-label`, y respeta reducir movimiento.
8. Licencia y autoría documentadas. Coste: 0 €.
