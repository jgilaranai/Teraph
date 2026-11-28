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

## Fase 02 — Avatares 3D (coste previsto: 0 €)

- Instalar Three.js y React Three Fiber.
- `ThreeAvatar` con modelos GLB/GLTF estilizados: esqueleto y morph targets para expresiones y visemas.
- Respiración, parpadeo, gestos y animaciones de escucha, pensamiento y conversación.
- Carga diferida del motor 3D y bajada automática a SVG en equipos modestos.
- Decisión pendiente: origen de los modelos (creación propia o recursos con licencia).

## Fase 03 — IA real (requiere autorización y presupuesto)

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
