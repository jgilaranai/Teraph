# MODEL_CREATION_GUIDE — Cómo crear un personaje para el TERAPH 3D ENGINE

Esta guía está pensada para el artista 3D que haga los personajes definitivos. Toda la cadena es gratuita (Blender, gltf-transform, glTF Validator): **0 €**.

## 1. Reglas de origen

- Personajes **originales** de TERAPH. No pueden parecerse a personas reales ni a personajes comerciales.
- **No** se usan modelos descargados de procedencia o licencia desconocida.
- Si se parte de una base *open source*, debe ser **CC0** (o equivalente) y documentarse en `public/models/LICENSES.md`.
- Estilo: animación 3D estilizada, cálida y profesional. No hiperrealista ni infantil. Ver `AVATAR_SPECIFICATION.md §2`.

## 2. Escena en Blender

| Ajuste | Valor |
|---|---|
| Unidades | Métricas, escala 1 (1 unidad = 1 m) |
| Orientación | El personaje mira a **−Y en Blender**, que el exportador convierte en +Z en glTF |
| Origen | Entre los pies, a la altura del suelo (Y = 0) |
| Altura | Real (≈ 1,65–1,80 m). Si es un busto, que conserve su altura natural: el escenario lo sienta |
| Transformaciones | Aplicadas (Ctrl+A → *All Transforms*) antes de exportar |

## 3. Esqueleto

Nombres de hueso recomendados. El motor también reconoce variantes como `mixamorig:Head` o `eye.L`, pero estos son los preferidos:

| Papel | Nombre |
|---|---|
| Raíz / cadera | `Hips` |
| Columna | `Spine`, `Spine1`, `Spine2` (pecho) |
| Cuello / cabeza | `Neck`, `Head` |
| Ojos | `LeftEye`, `RightEye`. Los globos oculares deben ser **hijos** de estos huesos: el motor mueve la mirada girándolos |
| Mandíbula | `Jaw` |
| Brazos (opcional) | `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand` (y los `Right…`) |

- Máximo **65 huesos** para TERAPH (el Studio admite hasta 256 en una importación).
- Máximo **4 influencias por vértice**.
- Si los nombres son otros, se añaden a `bones` en la definición del registro (`avatarRegistry.ts`) sin tocar el motor.

## 4. Shape keys (morph targets)

Hacen falta **41 shape keys con estos nombres exactos**. La lista canónica está en `REQUIRED_MORPH_TARGETS` (`src/features/avatars/rig/blendshapes.ts`).

**Expresión (26, subconjunto ARKit):**
`browInnerUp, browDownLeft, browDownRight, browOuterUpLeft, browOuterUpRight, eyeBlinkLeft, eyeBlinkRight, eyeSquintLeft, eyeSquintRight, eyeWideLeft, eyeWideRight, eyeLookUpLeft, eyeLookUpRight, eyeLookDownLeft, eyeLookDownRight, eyeLookInLeft, eyeLookOutRight, eyeLookOutLeft, eyeLookInRight, cheekSquintLeft, cheekSquintRight, mouthSmileLeft, mouthSmileRight, mouthFrownLeft, mouthFrownRight, jawOpen`

**Visemas (15, Oculus/Meta):**
`viseme_sil, viseme_PP, viseme_FF, viseme_TH, viseme_DD, viseme_kk, viseme_CH, viseme_SS, viseme_nn, viseme_RR, viseme_aa, viseme_E, viseme_I, viseme_O, viseme_U`

Consejos:

- Esculpe cada shape key al **100 %** de su intensidad. El motor ya las mezcla de forma discreta (intensidad «sutil» = 0,75).
- `jawOpen` abre la boca **sin** sonrisa ni labios redondeados; los visemas añaden la forma de los labios.
- `eyeBlink*` cierra el párpado por completo; los ojos deben quedar tapados al 100 %.
- Si el modelo tiene huesos de ojos, los `eyeLook*` pueden ser casi neutros: el motor gira los huesos y deja esos morphs a 0.
- Si un canal no existe, el motor lo ignora sin error y el Studio lo lista como «falta».

## 5. Animaciones (acciones)

Hacen falta **8 acciones** con estos nombres exactos (`REQUIRED_CLIPS`):

| Acción | Duración | Bucle | Qué debe hacer |
|---|---|---|---|
| `idle_breathe` | 4–6 s | sí | Respiración y micro-balanceo. Es la **base**: el resto se suma encima |
| `listen_lean` | 1,5–2 s | sí | Inclinarse un poco hacia delante y ladear la cabeza |
| `think_look` | 2–3 s | sí | Mirada arriba o a un lado; mano a la barbilla (opcional) |
| `talk_gesture_a/b/c` | 2–4 s | sí | Gestos suaves al hablar (tres variantes que se alternan) |
| `nod_small` | ~0,9 s | no | Asentimiento breve |
| `concern_settle` | ~1,2 s | no | Postura recogida (estado de error) |

- Las acciones de estado se convierten en **aditivas** respecto a su primer fotograma. Empieza y termina cada acción en la pose de reposo, o en una pose coherente con `idle_breathe`.
- Anima **huesos**, no shape keys: las caras las gestiona el motor.
- Evita mover `Hips` en las acciones aditivas, porque desplaza todo el personaje.

## 6. Materiales y texturas

- Como máximo **4 materiales** (piel, pelo, ropa y ojos). PBR metallic-roughness.
- Piel con *fake SSS* por textura; nada de transmisión ni *subsurface* real.
- Pelo con *cards* y alpha-clip.
- Texturas incrustadas en el GLB: PNG, JPEG o WebP; ≤ 2048² en High.
  - **KTX2/Basis todavía no está soportado.** Hace falta añadir el transcodificador local a `public/`; queda pendiente para la fase del modelo definitivo.

## 7. Exportar desde Blender

*File → Export → glTF 2.0*:

| Opción | Valor |
|---|---|
| Formato | **glTF Binary (.glb)** |
| Include | *Selected Objects* (personaje + armature) |
| Transform | **+Y Up** |
| Mesh | *Apply Modifiers* · UVs · Normals |
| Shape Keys | ✅ (y *Shape Key Normals*) |
| Skinning | ✅ |
| Animation | ✅ *Actions* (NLA strips o acciones con *fake user*), *Always Sample Animations* |
| Compresión | Ninguna en Blender. Se comprime después con meshopt (§8) |

## 8. Optimizar y validar (gratis)

```bash
# Optimización (gltf-transform: CLI gratuita, se ejecuta en local)
npx @gltf-transform/cli optimize sofia_raw.glb sofia.glb --compress meshopt --texture-compress webp
# Validación oficial de Khronos (sin errores)
npx gltf-validator sofia.glb
```

- **Meshopt sí está soportado** por el motor (decodificador incluido en three.js, sin red).
- **No uses Draco ni KTX2** por ahora: el motor los rechaza con un mensaje claro.
- Objetivos de tamaño: ≤ 6 MB (High) y ≤ 2,5 MB (Low).

## 9. Probar el personaje en TERAPH

1. `npm run dev` → `http://localhost:5200/dev/avatar-studio` → **«Importar GLB / GLTF local»**.
2. Sigue la **lista de revisión** de [AVATAR_STUDIO_GUIDE.md](AVATAR_STUDIO_GUIDE.md).
3. Si todo va bien:
   - copia el archivo a `public/models/<id>.glb`;
   - para **Sofía**: sustituye `sofia.glb` y cambia `status` a `'final'` en `SOFIA_DEFINITION` (`avatarRegistry.ts`) y en `config/assistants.ts`;
   - para **otro especialista**: añade su `AvatarDefinition` al registro (escala, cámara, luz, escenario y, si hace falta, mapeos) y su `avatar.model` en `config/assistants.ts`.
4. `npm run check`. `glbAsset.test.ts` valida nombres y presupuestos del modelo de Sofía; para otros personajes, añade un test igual.
5. Exporta el JSON desde el Studio y adjúntalo a la revisión.

**El motor no se modifica** para cambiar o añadir personajes.
