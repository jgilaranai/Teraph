# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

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
