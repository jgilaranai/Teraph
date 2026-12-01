# JARVIS_REVIEW_0.2 — TERAPH 3D ENGINE (Desktop 0.2.2)

Respuesta punto por punto al prompt **«TERAPH 0.2 — Desarrollo del motor gráfico 3D»**.

> **Sobre el número de versión.** El prompt pide «actualizar a 0.2.0», pero esa versión ya existía (etiqueta Git `v0.2.0`, primer motor 3D). Para no reescribir ese punto de restauración, esta entrega es la **0.2.2**:
>
> | Versión | Contenido |
> |---|---|
> | `v0.2.0` | Motor 3D inicial + privacidad de las demos |
> | `v0.2.1` | Estudio de personajes |
> | **`v0.2.2`** | TERAPH 3D ENGINE modular + Avatar Studio |
>
> Todo sigue dentro de la fase 0.2.

## Resumen

| Criterio de aceptación (§19) | Estado | Evidencia |
|---|---|---|
| Motor tridimensional funcional | ✅ | `src/features/avatars/engine/` · [ENGINE_ARCHITECTURE.md](ENGINE_ARCHITECTURE.md) |
| Visualizar un personaje 3D | ✅ | Sofía en la sala y en el Studio · capturas 01–08 |
| Los estados controlan las animaciones | ✅ | `engine.test.ts` («los estados conversacionales controlan las animaciones») + E2E de la sala y del Studio |
| Importar modelos compatibles | ✅ | Studio → «Importar GLB / GLTF local» · E2E de importación válida y maliciosa |
| Avatar Studio funciona | ✅ | `/dev/avatar-studio` · 11 E2E · axe en tema claro y oscuro |
| Fallback SVG | ✅ | Sin WebGL, fallo de carga, error de render y **pérdida real de contexto WebGL** (E2E) |
| El resto de TERAPH sigue funcionando | ✅ | 197 tests unitarios + 54 E2E en verde, incluidos los flujos anteriores |
| Listo para sustituir el modelo provisional | ✅ | Registro de avatares + [MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md). Cambiar de modelo = un archivo y una línea |
| Pruebas ejecutadas y documentadas | ✅ | `review/0.2.2/checks.txt` |
| 0 € de gasto | ✅ | Sin servicios ni dependencias nuevas de pago. Sin dependencias npm nuevas |

## §2. Inspección previa y privacidad

- **Inspeccionado:** `AvatarEngine`, `SvgAvatar`, motor de conversación, emociones, `expressionToBlendshapes`, `textToVisemes`, especialistas, documentación, dependencias y Git.
- **Privacidad de las demos:** ya estaba **corregida en `v0.2.0`**:
  - continuar una demo crea una conversación de usuario con `decidePersistence()`;
  - el store protege las demos;
  - el borrado total cancela la actividad en curso.

  Los tests siguen en verde: `demoImmutability.test.tsx` (6) y el E2E «continuar una demo de Sofía crea una conversación nueva temporal y no toca la demo».
- **Git:** trabajo en la rama `dev/0.2-engine`, creada a partir de `dev/0.2` (`v0.2.1`). Etiqueta **`v0.2.2`** al cerrar.

## §3. Stack gráfico

- three 0.187 y @react-three/fiber 9.8, **ya instalados** en 0.2.0. **No se ha añadido ninguna dependencia.**
- **Drei no hace falta:** cargador, animaciones, cámara y luces están implementados en el propio motor (menos peso y control total).
- Meshopt usa el decodificador **incluido en three** (WebAssembly embebido, sin red).
- Todo se renderiza en el dispositivo.

## §4. Arquitectura del motor

Se ha seguido la organización propuesta, adaptada así:

| Propuesto | Implementado |
|---|---|
| `AvatarRenderer.tsx` | ✅ `AvatarRenderer.tsx` (capa R3F; sustituye a `ThreeAvatar`) |
| `AvatarController.ts` | ✅ Núcleo **sin React**: compone el resto de controladores |
| `AvatarModelLoader.ts` + `AssetManager.ts` | ✅ Unificados en `AssetManager.ts` (carga + caché + liberación) y `modelValidation.ts` (validación previa) |
| `AnimationController`, `ExpressionController`, `VisemeController`, `BlinkController`, `BreathingController`, `GazeController`, `CameraController`, `LightingController`, `PerformanceController` | ✅ Uno por archivo y con nombre igual |
| `EnvironmentController` | ✅ `EnvironmentController.tsx` (componente R3F) |
| `AvatarErrorBoundary.tsx`, `types.ts` | ✅ |
| (extra) | `avatarRegistry.ts` (registro), `engineStore.ts` (controles del Studio y telemetría), `resources.ts` |

Los controladores no importan React ni el DOM: se prueban en Node sin WebGL (41 tests) y podrán usarse en una PWA o en Capacitor.

## §5. Carga de personajes

- **GLB y GLTF:**
  - en la app, GLB del propio origen;
  - en el Studio, archivos locales `.glb` y `.gltf` autocontenidos.
- **Soporte:** esqueletos, AnimationClips, morph targets, materiales PBR y texturas incrustadas (PNG, JPEG o WebP).
- **Registro centralizado** (`avatarRegistry.ts`). Cada definición incluye:
  - identificador, ruta, escala, posición y rotación;
  - animaciones (por papel), mapeo de huesos, de expresiones y de visemas;
  - cámara, iluminación, escenario, calidad (por defecto y máxima);
  - fallback y licencia.
- **Cualquier personaje compatible** se carga sin tocar la lógica:
  - huesos con nombres de Mixamo o Blender (`autoBoneMap`);
  - morphs con otros nombres o prefijos (`autoMorphMap`);
  - clips con otros nombres (`inferAnimationRoles`).

  Probado con modelos sintéticos sin morphs, sin huesos y con nombres ajenos.
- **Carga diferida:** three.js va en un chunk aparte. `verify-build` comprueba que no se precarga.
- **Fallback SVG:** se activa sin WebGL, con un modelo inexistente o inválido, con un error de render o al perder el contexto.

## §6. Primer modelo de prueba

- **Blender no está instalado**, así que no se ha podido generar un modelo con Python en Blender. Se mantiene el modelo **procedural provisional** (`npm run avatar:build`), que sí permite probar:
  - cabeza, ojos (huesos), boca y mandíbula;
  - parpadeo y respiración;
  - 8 expresiones y 8 clips de conversación.
- **No se ha descargado ningún modelo.** Recursos documentados en [AVATAR_ASSET_REPORT.md](AVATAR_ASSET_REPORT.md) §1 y §8.
- La calidad artística definitiva queda para la Fase 02b. Hay una guía para el artista: [MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md).

## §7. Sistema de animaciones

| Estado | Implementación |
|---|---|
| IDLE | Clip base `idle_breathe` (respiración + micro-giros), parpadeo procedural, balanceo de cabeza en High y micro-sacádicos |
| LISTENING | `listen_lean` (inclinación y ladeo) + **mirada orientada a la cámara** (85 %) |
| THINKING | `think_look` + mirada «buscando» sin seguir al usuario |
| SPEAKING | Visemas + mandíbula; `talk_gesture_a/b/c` alternados; mirada al usuario (60 %); expresión según la emoción |
| ERROR | `concern_settle` (una vez, se mantiene); `reset()` vuelve a pose y cara neutras |

- **Mezcla:** base normal + clip de estado aditivo con fundido cruzado de 0,35 s. Tras el fundido nunca hay dos clips de estado a la vez (comprobado en test).
- **Amortiguación:** vidas medias de 0,22 s (expresión), 0,05 s (boca) y 0,35 s (cabeza).
- El asentimiento es puntual y no interrumpe el clip de estado.

## §8. Expresiones faciales

- **Control independiente por zonas:** cejas, párpados, ojos, mejillas, mandíbula, labios y sonrisa. En el Studio: «Control por zonas», canal a canal.
- **Inclinación de cabeza** por emoción (capa aditiva).
- **Integración con el sistema emocional existente:** `resolveExpression` → `expressionToBlendshapes`, el mismo pipeline que el SVG.
- **Expresiones de referencia:** neutral, alegría/calidez, empatía, preocupación y reflexión, más calma, atención y seriedad.
- **Intensidad 0–1:** emocional y global.
- **Transiciones suaves**, con un test que comprueba que el primer fotograma no salta al valor final.
- **Morphs inexistentes:** se ignoran sin error y se listan (test con un modelo sin morphs).
- El reconocimiento emocional **no es un diagnóstico**; así lo indican el código y la app.

## §9. Visemas

| Requisito | Estado |
|---|---|
| Secuencias temporizadas | ✅ `playTimeline([{viseme, start, end, weight}])` |
| Intensidad de articulación | ✅ 0–1 (escala peso y mandíbula; test) |
| Apertura de mandíbula | ✅ `VISEME_JAW` por visema |
| Interpolación | ✅ Fundido de 60 ms por evento + amortiguación de la boca |
| Silencio | ✅ `viseme_sil` y vuelta a silencio al acabar la secuencia |
| Cancelación inmediata | ✅ `cancelSpeech()`: la boca se cierra en el siguiente fotograma, sin amortiguar (test) |
| Adaptación a modelos | ✅ `visemeMap` + mapeo automático |
| Demostraciones con `textToVisemes()` | ✅ En la sala y con «Hablar frase» en el Studio |
| Interfaz para la voz futura | ✅ `AvatarController.playVisemeTimeline()` |

**No hay sincronización con audio** y no se presenta como precisa. Lo indican la app, el Studio y la documentación.

## §10. Cámara e iluminación

- **Cámara:**
  - primer plano, plano medio, plano americano y cuerpo completo, calculados con las **medidas reales** del modelo;
  - rotación de inspección (±180°), elevación y zoom, con ratón o táctil;
  - en vertical se aleja para que quepa el ancho.
- **Luz:**
  - principal, relleno, contraluz y ambiental;
  - 4 esquemas: cálida, neutra, contraste y estudio;
  - exposición ajustable;
  - sombras suaves (PCF; three 0.187 retiró `PCFSoftShadowMap`, así que el suavizado se hace con `shadow.radius`).
- **Reducción:**
  - Low quita sombras y contraluz;
  - Medium usa un mapa de sombras de 512 px.

## §11. Entornos 3D

- **Sistema de escenarios intercambiables** (`ENVIRONMENTS`): `none` y `consultation`. Cada especialista tendrá el suyo más adelante.
- **Consulta provisional de Sofía:**
  - paredes neutras, luz cálida (ventana y lámpara con luz puntual en High/Medium);
  - butaca donde se sienta el busto, mesita, planta, estantería con libros, cuadro y alfombra;
  - niebla para dar profundidad.
- **Construcción:** solo geometrías básicas, sin texturas: unos 30 draw calls más que sin escenario en High (94 frente a 64) y 16 más en Low.
- **Se puede desactivar:** «Sin escenario» deja ver el fondo 2D o transparente. En la sala es opcional (Configuración → «Escenario 3D», desactivado por defecto) y, si se activa, ocupa todo el escenario con bordes fundidos.

## §12. TERAPH Avatar Studio

**Ruta:** `/dev/avatar-studio`. **Deshabilitada en producción:**

- la ruta solo existe con `import.meta.env.DEV`;
- `verify-build` busca su rastro en `dist/` en cada `npm run check`.

**Distribución:** paneles izquierdo (modelos y recursos), central (visor), derecho (propiedades) e inferior (animación, labios y métricas).

| Funcionalidad | Estado |
|---|---|
| Seleccionar avatar · importar GLB local · inspeccionar huesos y morph targets | ✅ |
| Reproducir, pausar y cambiar la velocidad | ✅ |
| Estados · expresiones · intensidad · visemas manuales | ✅ |
| Parpadeo · respiración · cámara · iluminación · color de fondo · cuadrícula · wireframe | ✅ (+ esqueleto) |
| Calidad gráfica · comparar SVG y 3D · restablecer · exportar JSON | ✅ |
| **Importación segura** | ✅ |

Cómo se protege la importación:

- validación previa (formato, versión, límites de tamaño y complejidad);
- **rechazo de cualquier URI externa** y de extensiones sin decodificador;
- un `LoadingManager` que bloquea URLs que no sean `data:`, `blob:` o del propio origen;
- doble comprobación tras el parseo;
- glTF no ejecuta código.

El E2E verifica que la importación de un modelo malicioso **no hace ninguna petición de red**.

## §13. Rendimiento

Las tres calidades, el DPR limitado, la gestión de GPU, la pausa, la carga diferida, la pérdida de contexto, el movimiento reducido y el lienzo único están implementados. Detalle en [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## §14. Panel de métricas

Separa tres tipos de dato:

- **Medido:** FPS, ms por fotograma, draw calls, triángulos renderizados, geometrías y texturas.
- **Calculado del archivo:** tamaño, triángulos, huesos, morphs y clips.
- **Estimado:** memoria de GPU.

También muestra la animación actual, el estado, la expresión y el visema.

**Mediciones reales:**

- hechas en el equipo de desarrollo, una RTX 3060 de sobremesa (≈ 126–130 FPS a DPR 1);
- etiquetadas como **no representativas** de un portátil medio o un móvil;
- no se ha inventado ninguna cifra;
- falta medir en esos dispositivos.

## §15. Integración con TERAPH

- `AvatarEngine` sigue siendo el punto de entrada.
- **Configuración → «Tipo de avatar»:** Automático / 3D / 2D. La migración convierte el antiguo «3D desactivado» en 2D.
- Sofía usa el 3D experimental; los otros cinco siguen en SVG (test y E2E).
- Historial, navegación, configuración, temas y motor conversacional sin cambios.

## §16. Preparación para móvil

- El núcleo no usa APIs de escritorio.
- Pointer Events (táctil) en el visor.
- Cámara adaptada a formato vertical.
- Decisión automática de 3D según WebGL2, núcleos, memoria y ahorro de datos.
- Calidad Low.

**La versión móvil no se ha desarrollado ni probado.**

## §17. Pruebas

| Pedido | Dónde |
|---|---|
| Carga de modelos | `engine.test.ts` (GLB real) · E2E del Studio |
| Modelos inválidos | `engine.test.ts`: vacío, truncado, no glTF, glTF 1.0 · E2E «texto.glb» |
| Fallback SVG | E2E «un fallo de carga cae al SVG y se recupera» · `avatar3dComponents.test.tsx` |
| Cambio de estado | `engine.test.ts` · E2E sala y Studio |
| Interpolación de expresiones | `engine.test.ts` |
| Morph targets inexistentes | `engine.test.ts` (modelo sin morphs y modelo con nombres ajenos) |
| Cancelación de animaciones y habla | `engine.test.ts` (`cancelSpeech`, `reset`, `dispose`, pausa) |
| Liberación de recursos | `engine.test.ts` (AssetManager: `dispose` tras el margen, no en remontajes) · E2E «al salir de la sala se libera el lienzo» |
| Pérdida del contexto WebGL | E2E con `WEBGL_lose_context` **real** |
| Privacidad del historial | `privacy.test.ts` (12) · `demoImmutability.test.tsx` (6) · E2E demo |
| Importación segura | `engine.test.ts` (URIs externas, extensiones, imágenes, límites) · E2E sin peticiones de red |
| Studio inaccesible en producción | `scripts/verify-build.mjs` (en `npm run check`) |

**Resultados:**

| Prueba | Resultado |
|---|---|
| TypeScript | 0 errores |
| ESLint | 0 errores y 0 avisos |
| Prettier | OK |
| Tests unitarios | **197/197** |
| E2E | **54/54** (axe sin violaciones graves en todas las rutas, en tema claro y oscuro) |
| Build | OK |
| `verify-build` | OK |

Registro completo en `review/0.2.2/checks.txt`.

**No probado aquí:**

- rendimiento en portátil medio y móvil;
- calidad visual subjetiva;
- sincronización con audio (no existe).

## Errores encontrados y corregidos gracias a las pruebas

1. **Bucle infinito de descargas** cuando un modelo fallaba: el error se borraba de la caché, React pedía una promesa nueva en cada render y nunca se llegaba al SVG. Ahora el fallo queda en caché y el reintento es explícito.
2. Un servidor SPA devolvía `index.html` (200) para un modelo inexistente. Ahora se trata como «no encontrado».
3. El reintento importaba `AssetManager`, y con él three.js, en **cada miniatura**. Ahora solo ocurre tras un fallo 3D, y `verify-build` lo vigila.
4. Los `eyeLook*` contaban como «faltan» cuando la mirada va por huesos.
5. El Studio borraba la telemetría en el doble montaje de StrictMode.
6. El tamaño del modelo en el registro no coincidía con el archivo. Ahora hay un test.
7. Faltaba contraste y foco de teclado en las listas con scroll del Studio (axe).

## Entrega

- `TERAPH_0.2_REVIEW.zip`: sin `node_modules`, `.git`, `dist`, secretos ni datos personales.
- Capturas en `review/0.2.2/screenshots/`:
  1. Avatar Studio
  2. Sofía en reposo
  3. Sofía hablando (consulta 3D)
  4. Sofía escuchando
  5. Panel de expresiones
  6. Panel de iluminación
  7. Rendimiento con wireframe, esqueleto y cuadrícula
  8. Comparación SVG/3D
- Etiqueta Git `v0.2.2` en `dev/0.2-engine`. `main` sigue en `v0.1.2` hasta que el usuario autorice la fusión.

## Limitaciones pendientes (honestas)

- **El aspecto de Sofía es provisional** (geométrico; busto sin brazos ni piernas). Hace falta un artista 3D.
- Sin LOD ni KTX2 (§6 de PERFORMANCE_REPORT).
- Sin medición en portátil medio ni en móvil.
- Los labios siguen el texto, no el audio.
- R3F 9.8 emite un aviso de obsolescencia (`THREE.Clock`) que viene de la librería, no de TERAPH.

**No se ha avanzado hacia OpenAI ni se han creado los seis personajes definitivos.**
