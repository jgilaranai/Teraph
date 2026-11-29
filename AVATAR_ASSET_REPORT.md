# AVATAR_ASSET_REPORT — Activo 3D de Sofía (TERAPH 0.2.0)

> **Estado: MODELO PROVISIONAL (placeholder).** No es el diseño artístico definitivo de Sofía.
> Sirve para validar el motor 3D de extremo a extremo. Se marca como provisional en el archivo (`userData.teraph.status = "placeholder"`), en la configuración (`avatar.model.status`) y en la interfaz («Prototipo 3D · modelo provisional»).

## 1. Origen y licencia

| Campo | Valor |
|---|---|
| Archivo | `public/models/sofia.glb` |
| Generador | `scripts/avatar/build-sofia-placeholder.mjs` (`npm run avatar:build`) |
| Método | Geometría **procedural** creada por código con Three.js y exportada con `GLTFExporter` (glTF 2.0 binario) |
| Recursos de terceros | **Ninguno** (sin texturas, mallas ni rigs externos) |
| Licencia | Original de TERAPH. No se basa en una persona real ni en un personaje comercial |
| Coste | 0 € |
| Por qué procedural | Blender **no está instalado** en el equipo de desarrollo y no se contrataron servicios. La fase pedía validar el motor; un modelo de calidad artística requiere trabajo humano (§6) |

## 2. Medidas reales del archivo

Datos de la salida del generador y de `src/tests/glbAsset.test.ts`:

| Requisito (AVATAR_SPECIFICATION §4) | Límite | Sofía provisional | ✓ |
|---|---|---|---|
| Formato | GLB, glTF 2.0 | GLB | ✅ |
| Tamaño | ≤ 6 MB (high) | **898,9 KB** | ✅ |
| Triángulos | ≤ 40.000 (high) | **20.964** | ✅ |
| Morph targets | 41 con nombres exactos | **41** (26 ARKit + 15 visemas) | ✅ |
| Clips | 8 con nombres exactos | **8** | ✅ |
| Esqueleto | Hips…Head, ojos, mandíbula | **9 huesos**: Hips, Spine, Spine1, Spine2, Neck, Head, LeftEye, RightEye, Jaw | ✅ |
| Skinning | Influencias ≤ 4 | Torso `SkinnedMesh` ponderado entre Spine1, Spine2 y Neck | ✅ |
| Texturas | ≤ 2048², KTX2 | Ninguna (color por vértice y materiales PBR planos) | ✅ |
| LOD1 / LOD2 | Mallas de 20k y 8k | **No incluidas** (la calidad Low reduce DPR y movimiento, no la malla) | ⚠️ |
| Validación Khronos | 0 errores | **No ejecutada** (el validador no está instalado). Se valida cargando con `GLTFLoader` en los tests | ⚠️ |

## 3. Estructura del personaje

| Parte | Mallas | Morph targets |
|---|---|---|
| Cabeza | `Head_Skin` (esfera deformada: mandíbula y barbilla), `Nose`, `Ear_L/R` | — |
| Ojos (hijos de `LeftEye`/`RightEye`) | `Eyeball_*`, `Iris_*`, `Pupil_*`, `Glint_*` | `eyeLook*` en el iris (declarados; el motor mueve la mirada **con los huesos** y deja estos a 0, ver §5) |
| Párpados | `Lid_Upper_*` (casquete con pestaña por color de vértice), `Lid_Lower_*` | `eyeBlink*`, `eyeWide*`, `eyeSquint*`, `cheekSquint*` |
| Cejas | `Brow_L/R` (tubo curvo) | `browInnerUp`, `browDown*`, `browOuterUp*` |
| Mejillas | `Cheek_L/R` (rubor translúcido) | `cheekSquint*` |
| Boca | `Lip_Upper`, `Lip_Lower` (medias elipses), `Teeth_Upper`, `Mouth_Inner` | `jawOpen`, `mouthSmile*`, `mouthFrown*` y los 15 `viseme_*` |
| Pelo | `Hair_Cap` (nacimiento del pelo con raya lateral), `Hair_Back` (melena ondulada), `Hair_Strand_L/R` | — |
| Cuerpo | `Torso` (skinned; cárdigan lavanda abierto en V sobre top violeta), `Neck_Skin`, `Pendant_*` | — |

**Clips:** `idle_breathe` (base en bucle: respiración y micro-giros), `listen_lean`, `think_look`, `talk_gesture_a/b/c`, `nod_small`, `concern_settle`. Todos animan huesos (cuaternión y posición). En el motor, los de superposición se convierten en **aditivos**.

## 4. Dirección artística: qué se cumple y qué no

| Requisito | Provisional | Comentario |
|---|---|---|
| Mujer adulta ~35 años, rasgos expresivos | ⚠️ Parcial | Proporciones simples; ojos grandes estilizados. No transmite edad ni matices como lo haría un modelo esculpido |
| Pelo castaño ondulado | ⚠️ Parcial | Volumen y ondas procedurales; sin mechones ni brillo de pelo |
| Cárdigan lavanda | ✅ | Abierto en V sobre top violeta, con ribete |
| Profesional, cálida y cercana | ⚠️ Parcial | La expresión funciona (sonrisa, «ojos que sonríen», cejas), pero el acabado es geométrico |
| Estética de animación 3D contemporánea | ❌ | Se necesita escultura, topología facial y *shading* de piel de calidad (§6) |
| No hiperrealista, no infantil | ✅ | — |
| No basada en persona real ni personaje comercial | ✅ | Construida por primitivas |

## 5. Decisiones técnicas del activo

- **Mirada por huesos:** los ojos (globo, iris, pupila y brillo) cuelgan de `LeftEye`/`RightEye`, así que girar el hueso mueve todo el conjunto con coherencia. Los blendshapes `eyeLook*` existen para cumplir el contrato, pero el motor los fija a 0 para no duplicar el movimiento.
- **Párpados como casquetes:** sus morph targets cambian el ángulo de cobertura sin cambiar el número de vértices.
- **Boca en dos labios:** con la boca cerrada se tocan; los visemas y `jawOpen` los separan y dejan ver el interior y los dientes.
- **Busto sin brazos:** los gestos son de torso, cuello y cabeza.

## 6. Lo que falta para el personaje definitivo (requiere intervención humana)

**Perfil necesario:** artista 3D de personajes (modelado, *retopology*, rig facial y animación) con Blender (gratuito).

| # | Tarea | Entregable | Criterio |
|---|---|---|---|
| 1 | Concept art de Sofía (frente, perfil y ¾) con la paleta de `AVATAR_SPECIFICATION §2` | 3 láminas | Aprobación del usuario |
| 2 | Escultura de cabeza y busto estilizados (y brazos si se quieren gestos de manos) | `.blend` | Estilo «animación 3D contemporánea», no hiperrealista |
| 3 | Retopología para animación facial (bucles en ojos y boca) | Malla ≤ 40k tris + LOD1 20k + LOD2 8k | Presupuestos §4 |
| 4 | UV y texturas (piel con SSS falso, pelo con *cards* y alpha) | PNG → KTX2 | ≤ 2048² y ≤ 12 MB de GPU |
| 5 | Rig humanoide con los **nombres de hueso exactos** | Armature | Lista de §2 de este informe |
| 6 | **41 shape keys con los nombres exactos** (`REQUIRED_MORPH_TARGETS`) | Shape keys | `npm test` → `glbAsset.test.ts` en verde |
| 7 | **8 acciones con los nombres exactos** (`REQUIRED_CLIPS`) | Acciones NLA | Ídem |
| 8 | Exportar GLB (+Y arriba, mirando a +Z, metros) y optimizar con `gltf-transform` (meshopt, KTX2) | `public/models/sofia.glb` | ≤ 6 MB; glTF Validator sin errores |
| 9 | Revisión en el Avatar Lab (`AVATAR_LAB_GUIDE.md`) | Capturas | Aprobación del usuario y de JARVIS |

**Sustitución:** basta con reemplazar `public/models/sofia.glb` y cambiar `avatar.model.status` a `'final'` en `config/assistants.ts`. **No hace falta tocar el código del motor.** Si falta algún nombre, los tests lo indican.

## 7. Problemas visuales conocidos del provisional

- El nacimiento del pelo deja un borde visible.
- El rubor es un disco translúcido.
- El cuello parece algo largo en el encuadre de busto.
- Los hombros son poligonales y el cárdigan no tiene pliegues.
- La nariz es una esfera simple; no hay pestañas reales (solo un borde oscuro en el párpado).
