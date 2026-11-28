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

**Siguiente paso: TERAPH 0.2, solo con autorización.**

## Fase 02 — Avatares 3D (coste previsto: 0 €)

- Base técnica lista: [AVATAR_SPECIFICATION.md](AVATAR_SPECIFICATION.md), `expression.ts` y `rig/blendshapes.ts` (con tests).
- Primer personaje: **Sofía**.
- Instalar Three.js y React Three Fiber.
- `ThreeAvatar` con modelos GLB/GLTF estilizados: esqueleto y morph targets para expresiones y visemas.
- Respiración, parpadeo, gestos y animaciones de escucha, pensamiento y conversación.
- Carga diferida del motor 3D y bajada automática a SVG en equipos modestos.
- Decisión pendiente: origen de los modelos (creación propia o recursos con licencia).

## Fase 03 — IA real (requiere autorización y presupuesto)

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
