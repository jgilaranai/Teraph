# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [0.2.4] — 2026-12-13 · Sofía V3 y clips emocionales

Detalle completo en [SOFIA_V3_REVIEW.md](SOFIA_V3_REVIEW.md).

### Añadido
- **Sofía V3** (`public/models/Sofia-v3.glb`) como modelo activo. **Sofía V2** (`sofia.glb`, intacta) queda registrada como respaldo: si V3 no carga se usa V2, y si tampoco, el SVG.
- **Capa de clips emocionales** (`EmotionClipController`): los 7 clips `emotion_*` se conectan al motor emocional.
  - Transiciones suaves (subida 0,3 s, bajada 0,8 s), intensidad variable y vuelta progresiva a neutral.
  - Parpadeo, mirada, visemas y mandíbula al hablar quedan fuera de la capa: los gestionan sus controladores.
- **Avatar Studio · panel «Emociones (clips V3)»:**
  - emoción, intensidad 0–100 %, reproducir el clip completo y detener;
  - transición A→B, capa sí/no y pesos en vivo;
  - botón «Ver V2 / Ver V3».
- Panel de depuración de la sala: filas «Capa emocional» y «Respaldo de modelo».

### Corregido
- El respaldo de modelo no llegaba a dibujarse (red de seguridad sin reiniciar) y la doble caída no llegaba al SVG.
- La pérdida de contexto WebGL va directa al SVG (no prueba otro modelo).
- «Rebote» del clip «una vez» al terminar y cola de varios segundos en la vuelta a neutral.

### Calidad
- 20 tests unitarios nuevos (`sofiaV3.test.ts`) → 226. 9 E2E nuevos (`sofiaV3.spec.ts`) → 65.
- Aviso: V3 tiene 77.728 triángulos (por encima del presupuesto High de 40.000 de la especificación). Ver SOFIA_V3_REVIEW.md §7.

## [0.2.3] — 2026-12-13 · Conversar con tus personajes

### Añadido
- **Hablar con los personajes del Estudio de personajes:** botón «Hablar» en cada tarjeta y «Hablar con …» al editar.
- Sala `/sala/<rol>?personaje=<id>`:
  - muestra el nombre, el aspecto, el color y la personalidad del personaje;
  - lleva la etiqueta «Personaje propio» y la bienvenida con su nombre (sigue presentándose como IA).
- Las respuestas, el protocolo, la detección de riesgo y la **privacidad son las del rol base**: un personaje sobre Sofía, Adrián o Elena nunca se guarda en el dispositivo.
- La conversación recuerda el personaje (`character: { id, name }`):
  - el historial y el inicio muestran su nombre y su avatar;
  - al reabrirla vuelve el personaje;
  - si se borró, se habla con el especialista base y aparece un aviso.
- El motor de conversación no mezcla conversaciones: hablar con Lía no continúa una conversación con Sofía, ni al revés.

### Corregido
- El menú lateral ya no resalta al especialista base mientras hablas con un personaje.
- **Avatar Studio:** «Forzar pérdida de contexto WebGL» se perdía si se pulsaba antes de que el lienzo existiera. Ahora queda pendiente. Lo detectó el E2E con la máquina cargada.

### Git
- `main` avanza hasta la 0.2.2 (fusión directa, sin reescribir historia). La 0.2.3 se desarrolla en `dev/0.2.3`.

### Calidad
- 9 tests unitarios nuevos (`characterChat.test.tsx`) → 206. 2 E2E nuevos (hablar con un personaje; privacidad de un personaje sobre Sofía) → 56.

## [0.2.2] — 2026-12-01 · TERAPH 3D ENGINE

Respuesta al prompt «TERAPH 0.2 — Desarrollo del motor gráfico 3D». Detalle en [JARVIS_REVIEW_0.2.md](JARVIS_REVIEW_0.2.md) y [ENGINE_ARCHITECTURE.md](ENGINE_ARCHITECTURE.md). Se numera 0.2.2 porque la etiqueta `v0.2.0` ya existe y se conserva como punto de restauración.

### Motor (refactorización modular)
- `features/avatars/three/` → `features/avatars/engine/`, con controladores independientes y **sin React**: `AvatarController`, `AnimationController`, `ExpressionController`, `VisemeController`, `BlinkController`, `BreathingController`, `GazeController`, `CameraController`, `LightingController`, `PerformanceController` y `AssetManager`.
- Capa R3F: `AvatarRenderer` (sustituye a `ThreeAvatar`), `EnvironmentController` y `AvatarErrorBoundary`.
- **Registro de avatares** (`avatarRegistry.ts`): modelo, escala, posición, rotación, papeles de animación, huesos, mapeos de expresiones y visemas, cámara, luz, escenario, calidad, fallback y licencia.
- Mapeo automático de huesos (Mixamo, Blender…) y de morph targets; papeles de animación deducidos; respiración procedural; mirada por morphs si no hay huesos de ojos. Lo que falta se ignora sin error.
- Visemas: secuencias temporizadas (interfaz para la voz futura), articulación, mandíbula por visema y **cancelación inmediata**.
- Mirada orientada hacia el usuario (la cámara) al escuchar y hablar, con límites.
- Cámara: primer plano, plano medio, plano americano y cuerpo completo, calculados con las medidas del modelo; órbita y zoom; adaptación a formato vertical.
- Iluminación: 4 esquemas de tres puntos + ambiental; exposición; sombras PCF según la calidad.
- **Consulta 3D de Sofía** (provisional, geometría ligera), opcional en la sala: Configuración → «Escenario 3D».
- Meshopt admitido (el decodificador viene incluido en three, sin red).

### Avatar Studio (`/dev/avatar-studio`, solo desarrollo)
- Sustituye al Avatar Lab, que ahora redirige aquí. Es un editor con paneles de modelos y recursos, visor, propiedades, animación, labios y métricas.
- Funciones:
  - importación local **segura** de GLB/GLTF;
  - inspección de huesos, morphs (con su peso en vivo) y clips;
  - reproducción, pausa y velocidad de los clips;
  - expresiones por zonas y visemas manuales;
  - cámara, luz, fondo, cuadrícula, wireframe y esqueleto;
  - comparar SVG/3D, restablecer y **exportar JSON**;
  - forzar una pérdida real del contexto WebGL.
- Métricas separadas en medidas, calculadas y estimadas.

### Integración
- Configuración: «Tipo de avatar» Automático / 3D / 2D (migración de ajustes v2→v3) y «Escenario 3D (experimental)».
- El aviso «Prototipo 3D» solo aparece cuando de verdad se está usando el 3D.

### Correcciones encontradas al probar
- **Bucle infinito de descargas** cuando un modelo no cargaba: el error se borraba de la caché y React volvía a pedirlo. Ahora el fallo queda en caché y solo se reintenta de forma explícita.
- Si un servidor SPA devuelve HTML (200) para un modelo inexistente, se trata como «no encontrado».
- El reintento ya no descarga three.js en cada miniatura (la carga diferida la protege `verify-build`).
- Los canales `eyeLook*` no cuentan como «faltan» cuando la mirada va por huesos.
- El Studio ya no borra la telemetría en el doble montaje de StrictMode.
- Contraste y foco de teclado en las listas con scroll del Studio (axe).
- El tamaño del modelo en el registro no coincidía con el archivo real; ahora un test lo comprueba.

### Calidad
- 42 tests unitarios nuevos (41 en `engine.test.ts` y 1 de la decisión automática). En total: **197 unitarios** y **54 E2E**; el Studio entra en la auditoría axe en tema claro y oscuro.
- `scripts/verify-build.mjs` en `npm run check`: el Studio no está en `dist/` y three.js no se precarga.
- Documentación nueva: ENGINE_ARCHITECTURE, AVATAR_STUDIO_GUIDE (sustituye a AVATAR_LAB_GUIDE), MODEL_CREATION_GUIDE y PERFORMANCE_REPORT.

## [0.2.1] — 2026-11-29 · Estudio de personajes

### Añadido
- **Estudio de personajes** (`/personajes`, nuevo apartado «Personajes» en la navegación):
  - nombre, rol base (uno de los seis especialistas), hasta 3 rasgos de personalidad y expresividad;
  - piel (8 tonos), color y estilo de pelo, ojos, cejas, prenda, color de ropa, color de acento y accesorio;
  - botón «Sorpréndeme» (combinación aleatoria);
  - vista previa en vivo con el AvatarEngine (SVG), con prueba de estados y emociones;
  - galería «Mis personajes» (hasta 12): editar, duplicar y eliminar (con confirmación).
- `characterStore`: personajes guardados **solo en el dispositivo** e incluidos en «Eliminar todos los datos». Lo leído del disco se valida (`normalizeCharacter`) y lo corrupto se descarta.

### Reglas
- El rol base fija conocimientos, límites, protocolo y privacidad (`sensitiveDomain`): la apariencia nunca los relaja.
- El nombre no puede atribuir una profesión titulada ni una autoridad («Doctora», «Abogado», «Policía»…): los personajes son IA.
- La vista previa no carga el 3D (ni el modelo provisional de Sofía). El 3D de personajes propios queda para cuando exista el modelo base definitivo.

### Calidad
- 16 tests nuevos (`characters.test.tsx`) → 155 unitarios. 4 E2E nuevos (flujo completo + axe en ambos temas) → 48.
- Aún no se puede **conversar** con un personaje propio: es la siguiente fase y necesita autorización.

## [0.2.0] — 2026-11-28 · Motor de avatares 3D y prototipo de Sofía

Detalle en [JARVIS_REVIEW_0.2.md](JARVIS_REVIEW_0.2.md).

### Privacidad (corrección de la segunda auditoría)
- Las conversaciones de demostración son **inmutables**: continuar una demo crea una conversación nueva de usuario con `decidePersistence()` aplicado. Protección también en el store y en la puerta de disco.
- «Eliminar todos los datos» cancela antes cualquier respuesta, escucha o audio en curso (`services/activity`).
- Aviso «Conversación de demostración (solo lectura)» en el chat.

### Motor 3D
- `ThreeAvatar` (Three.js 0.187 + React Three Fiber 9.8, sin Drei), integrado en `AvatarEngine`:
  - carga GLB y animación esquelética (base y capas aditivas);
  - morph targets con interpolación amortiguada, mirada, parpadeo procedural, respiración y movimiento de cabeza;
  - visemas aproximados desde el texto, cámara, iluminación y fondo transparente.
- Carga diferida: Three.js no está en la carga inicial. El SVG se mantiene mientras carga el 3D y es el fallback automático (sin WebGL, error de modelo o contexto perdido).
- Calidades High, Medium y Low, límite de DPR, pausa con la pestaña oculta, liberación de recursos WebGL, bajada automática de calidad y movimiento reducido.
- Modo de depuración (`?avatarDebug=1`).
- Configuración → «Avatar 3D (prototipo)».

### Sofía
- Modelo **provisional** procedural original (`public/models/sofia.glb`, generado por `npm run avatar:build`): 899 KB, 20.964 triángulos, 41 morph targets, 8 clips, 9 huesos y torso con skinning. Marcado como provisional en todas partes.

### Avatar Lab (solo desarrollo)
- `/lab/avatares`: personaje, estados, emociones, animaciones, parpadeo, visemas, iluminación, cámara, calidad, 3D sí/no, comparación SVG y 3D, simulación de fallo de carga y métricas.

### Calidad
- Tests: de 108 a 139 unitarios y de componentes, y de 28 a 44 E2E (3D, privacidad de demos y accesibilidad del Lab y de la sala 3D).
- `tsconfig.test.json` separado: los tipos de Node solo están disponibles en los tests.
- Corregido: un falso «contexto WebGL perdido» al cambiar de calidad; contraste del enlace del Lab y de sus chips.

### Documentación
- `AVATAR_LAB_GUIDE.md`, `AVATAR_ASSET_REPORT.md` y `JARVIS_REVIEW_0.2.md`.

## [0.1.2] — 2026-11-28 · Estabilización (auditoría JARVIS)

Detalle punto por punto en [JARVIS_AUDIT_RESPONSE.md](JARVIS_AUDIT_RESPONSE.md).

### Seguridad y privacidad
- Las conversaciones con Sofía, Adrián y Elena (ámbitos psicológico, jurídico y sanitario) **nunca se guardan** en esta fase.
- Desactivar el historial borra al instante lo guardado (con confirmación) y las conversaciones nuevas pasan a ser temporales.
- Separación de conversaciones por origen (`demo` / `user`) y persistencia (`persistent` / `temporary`), con migración v1→v2.
- «Eliminar todos los datos», «Borrar mis conversaciones» y «Quitar/Restaurar demostración».
- Diálogo de confirmación accesible (`ConfirmHost`) para toda acción destructiva.
- Detector de riesgo **independiente** de las emociones (`services/safety`) con aviso de ayuda 112 / 024 / 016.

### Motor de conversación
- Sin condiciones de carrera: turnos invalidables, propietario de la sesión, bloqueo síncrono y limpieza completa.
- Nuevo estado de mensaje `cancelled` («Respuesta interrumpida»); las respuestas cortadas por recarga ya no aparecen como completas.
- Al escuchar con el micrófono se borra la emoción anterior (E5).

### Modo demostración
- Eliminado el interruptor de «modo demostración» (no existe IA real que activar). Configuración explica qué es simulado y qué es real.
- Etiqueta **SIMULADO** en el micrófono y distintivo «Modo demostración» en la sala.

### Sistema emocional
- Doble negación, «ni…ni», «sin», contraste («pero/aunque»), modismos y expresiones coloquiales; menos falsos positivos.
- Interfaz preparada para la señal de un modelo de IA (`confidence`, `source`, `secondary`, `combineWithModel`).
- Aclarado en la UI: no es una herramienta de diagnóstico.

### Accesibilidad y diseño
- Contraste WCAG AA: tokens «tenue», acentos y estados recalculados (de más de 150 incidencias a 0).
- Tarjetas de especialista navegables con teclado (enlaces reales).
- Miniaturas de avatar decorativas para los lectores de pantalla; avisos de la sala apilados.

### Calidad
- ESLint (+ react-hooks) en `tools/lint`, Prettier, tests de componentes (Testing Library), E2E con Playwright y axe.
- Tests: de 23 a 102 unitarios y de componentes, más 28 E2E.
- Requisito real de Node documentado: `^22.22.0 || ^24.0.0 || >=26.0.0` (el README decía ≥ 20 por error).
- `.gitattributes` (LF), `.nvmrc` y script `npm run check`.

### Preparación
- `AVATAR_SPECIFICATION.md` (Sofía 3D) y módulo `features/avatars/rig` (blendshapes ARKit y visemas, con tests).
- `docs/BACKEND_CONTRACT.md` (contrato del backend de IA; no implementado).

## [0.1.1] — 2026-11-28 · Emociones de los avatares

### Añadido
- Analizador emocional local (`services/emotion`), sin red ni coste. Detecta tristeza, ansiedad, enfado, alegría, duda y urgencia en español, con negaciones, intensificadores, exclamaciones y emojis.
- El avatar responde a la emoción del usuario de forma discreta: empatía, preocupación, calma, calidez, interés o seriedad. Reacciona ya **mientras escribes** (pasa a «atento») y hace un leve asentimiento al captar algo nuevo.
- Expresividad por especialista según su personalidad (Sofía 1.0 … Héctor 0.6).
- El simulador reconoce la emoción antes de responder («Siento mucho que estés pasando por esto…»).
- Etiqueta discreta junto al estado (p. ej. «En espera · Empatía»).
- Configuración → Expresiones emocionales: activar o desactivar, intensidad sutil o normal y mostrar etiqueta.
- Tests del analizador emocional.

### Corregido
- La cabecera de la sala ya no se desborda cuando el escenario es estrecho.

## [0.1.0] — 2026-11-28 · TERAPH Desktop 0.1

### Añadido
- Proyecto base: React 19, TypeScript estricto, Vite 8, Tailwind CSS 4, Motion, React Router, Zustand y Lucide.
- Sistema de diseño con tokens centralizados, tema oscuro y claro, alto contraste y escala de texto.
- Pantallas: bienvenida animada, dashboard, especialistas, perfil de especialista, sala de conversación, historial, memoria y configuración.
- Seis especialistas configurables (`config/assistants.ts`) con entorno visual, protocolos y limitaciones.
- `AvatarEngine` con renderizador SVG original: respiración, parpadeo, movimiento de cabeza, expresiones por estado y lip-sync básico.
- Estados del asistente: Idle, Listening, Thinking, Speaking y Error, cada uno con su efecto visual.
- `AIProvider` + `MockAIProvider`: streaming simulado, cancelación y error de prueba (`/error`).
- Panel de chat redimensionable y ocultable, con sugerencias, indicadores de actividad y subtítulos.
- Adaptadores de plataforma web: almacenamiento, micrófono, reconocimiento simulado, voz local del navegador, sonidos y notificaciones.
- Historial con búsqueda, filtros, apertura y eliminación. Memoria demo por especialista y compartida.
- Navegación inferior para ventanas estrechas (base de la versión móvil).
- Tests unitarios del proveedor simulado, la configuración y el lip-sync.
- Documentación: README, CLAUDE, ROADMAP, PROJECT_CONTEXT, ARCHITECTURE y CHANGELOG.
