# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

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
