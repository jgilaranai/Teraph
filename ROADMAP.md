# Roadmap de TERAPH

Cada fase empieza solo con autorización expresa, sobre todo si implica servicios de pago.

## ✅ Fase 01 — Desktop 0.1 (completada)

- Siete pantallas navegables: bienvenida, dashboard, especialistas y perfil, sala de conversación, historial, memoria y configuración.
- Seis especialistas con identidad visual, entorno y protocolos propios.
- `AvatarEngine` con renderizador SVG, cinco estados y animaciones básicas.
- `AIProvider` + `MockAIProvider` con streaming simulado.
- Adaptadores de plataforma web: almacenamiento, micrófono, voz, audio y notificaciones.
- Tema oscuro y claro, accesibilidad, movimiento reducido y calidad de animación.
- Coste: 0 €.

## ✅ 0.1.1 — Reacciones emocionales de los avatares

## ✅ 0.1.2 — Estabilización tras la auditoría JARVIS (78/100)

- Privacidad: historial desactivable con borrado inmediato, separación demo/real y temporal/persistente, borrado total, y ámbitos sensibles nunca persistidos.
- Motor de conversación sin condiciones de carrera (turnos, propietario de la sesión, estado `cancelled`).
- Modo demostración no desactivable; simulaciones identificadas (también el micrófono).
- Detector de riesgo independiente de las emociones (112 / 024 / 016).
- ESLint, Prettier, tests de componentes, E2E con Playwright y accesibilidad con axe (WCAG AA sin violaciones graves).
- Especificación del avatar 3D de Sofía y contrato del backend de IA (solo documentos).
- Coste: 0 €.

## ✅ 0.2.0 — Motor de avatares 3D y prototipo de Sofía (auditoría 0.1.2: 87/100)

- Privacidad: las conversaciones de demostración son inmutables; el borrado total cancela la actividad en curso.
- `ThreeAvatar` (Three.js + React Three Fiber) integrado en `AvatarEngine`, con carga diferida y fallback SVG.
- Sofía 3D con un **modelo provisional procedural** (validación del motor, no diseño final).
- Avatar Lab (solo desarrollo), modo de depuración, calidades, gestión de recursos y movimiento reducido.
- 139 tests unitarios y 44 E2E. Coste: 0 €.

## ✅ 0.2.1 — Estudio de personajes

- Crear, editar, duplicar y eliminar personajes propios sobre uno de los seis roles, con vista previa en vivo (SVG).
- Guardado solo en el dispositivo; validación de datos y de nombres (sin títulos profesionales).
- 155 tests unitarios y 48 E2E. Coste: 0 €.

## ✅ 0.2.2 — TERAPH 3D ENGINE

- Motor modular: núcleo sin React (controladores) + capa R3F; registro de avatares; carga GLB/GLTF con validación y liberación de GPU.
- Avatar Studio en `/dev/avatar-studio` (solo desarrollo), con importación local segura y métricas.
- Cámara (4 encuadres), iluminación (4 esquemas), consulta 3D de Sofía opcional y Configuración Automático / 3D / 2D.
- 197 tests unitarios y 54 E2E. Coste: 0 €.

## ✅ 0.2.3 — Conversar con tus personajes

- Botón «Hablar» en el Estudio de personajes. La sala muestra el nombre y el aspecto del personaje, con las respuestas, el protocolo y la privacidad de su rol base.
- El historial recuerda el personaje. `main` actualizado a 0.2.2.
- 206 tests unitarios y 56 E2E. Coste: 0 €.

## ✅ 0.2.4 — Sofía V3 y clips emocionales

- V3 activa con 15 clips (8 de estado + 7 emocionales); V2 de respaldo.
- Capa emocional sin conflictos con parpadeo, mirada, respiración y labios.
- Panel de emociones en el Avatar Studio.
- 226 tests unitarios y 65 E2E. Coste: 0 €.

**Pendiente de decidir (con autorización):**
- LOD de V3 para Medium/Low (77.728 triángulos) y medición en portátil y móvil.
- Fase 02b: el modelo definitivo de Sofía (artista 3D).
- Fase 03: IA real con backend propio (requiere presupuesto).
- Fusionar `dev/0.2.4` en `main`.

## Fase 02b — Personaje definitivo de Sofía (requiere intervención humana)

- Artista 3D con Blender (gratuito): concept, escultura, retopología, texturas, rig y los 41 shape keys y 8 acciones con los nombres exactos. Ver [MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md) y [AVATAR_ASSET_REPORT.md](AVATAR_ASSET_REPORT.md) §6.
- Transcodificador KTX2 local (texturas comprimidas) y LOD1/LOD2.
- LOD1 y LOD2, texturas KTX2 y validación con glTF Validator.
- Medición de FPS en hardware real (portátil de referencia y móvil de gama media).
- Sustitución: un archivo (`public/models/sofia.glb`) y `status: 'final'`. **El motor no cambia.**
- Después, los otros cinco especialistas con el mismo pipeline.

## Fase 03 — IA real (requiere autorización y presupuesto)

> No conectada todavía.

- Contrato ya documentado: [docs/BACKEND_CONTRACT.md](docs/BACKEND_CONTRACT.md).
- Backend propio (Supabase Edge Functions) que custodie la clave de OpenAI.
- `OpenAIProvider` (Responses API, streaming) registrado en `services/ai`.
- Instrucciones y protocolos de seguridad por especialista; detección de situaciones de riesgo y derivación.
- Límites de uso y control de costes.

## Fase 04 — Voz en tiempo real (requiere autorización)

- OpenAI Realtime API para conversaciones de voz.
- Adaptadores reales de reconocimiento y síntesis de voz.
- Lip-sync a partir de visemas o amplitud de audio.

## Fase 05 — Cuentas y memoria (requiere autorización)

- Supabase Auth y base de datos.
- Memoria real, cifrada y con consentimiento explícito, por especialista y compartida.
- Sincronización del historial entre dispositivos.

## Fase 06 — Móvil

- PWA instalable.
- Layout móvil: navegación inferior, chat como hoja desplegable y avatar a pantalla completa.
- Empaquetado con Capacitor para iOS y Android y adaptadores nativos de `PlatformServices`.
