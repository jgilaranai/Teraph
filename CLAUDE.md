# CLAUDE.md — Guía para trabajar en TERAPH

## Comandos
- `npm run dev`: servidor de desarrollo (puerto 5200; si está ocupado, Vite usa el siguiente).
- `npm run typecheck` / `npm run build` / `npm test`: ejecutar los tres antes de dar una fase por terminada.

## Reglas del proyecto
- **Coste 0 €** salvo autorización expresa. No añadir servicios de pago ni llamadas a APIs externas.
- **No avanzar de fase sin autorización** (IA real, 3D, móvil): ver ROADMAP.md.
- **Nunca** poner claves de API en el frontend. La IA real irá detrás de un backend propio.
- Todas las respuestas simuladas deben llevar `simulated: true` y mostrarse con `SimulationBadge`.
- Los asistentes siempre se identifican como IA. Héctor no es policía.
- No instalar dependencias de fases futuras (Three.js, Supabase, Capacitor…) hasta que toque.

## Dónde va cada cosa
- Nuevo especialista → `src/config/assistants.ts` + banco en `src/services/ai/mockResponses.ts`.
- Nuevo proveedor de IA → implementar `AIProvider` (`src/core/interfaces/AIProvider.ts`) y registrarlo en `src/services/ai/index.ts`.
- Nueva capacidad de plataforma → interfaz en `src/core/interfaces/platform.ts` e implementación en `src/platform/web`.
- Nuevo renderizador de avatar → componente con `AvatarRendererProps` registrado en `RENDERERS` (`src/features/avatars/AvatarEngine.tsx`).
- Colores, radios, sombras y animaciones → tokens en `src/styles/index.css` (`@theme`).
- Emociones → léxico en `src/services/emotion/LexiconEmotionAnalyzer.ts`, gestos en `EMOTION_TARGETS` (`src/features/avatars/SvgAvatar.tsx`), expresividad por especialista en `src/config/assistants.ts`.
- Navegación → `src/config/navigation.ts` (la comparten sidebar y bottom nav).

## Convenciones
- TypeScript estricto (`noUncheckedIndexedAccess` activado). Alias `@/` → `src/`.
- La lógica de negocio no consulta el tamaño de pantalla; solo los layouts usan `useLayoutMode()`.
- Las animaciones en bucle se hacen con CSS; las transiciones, con Motion. Hay que respetar `reduceMotion` y `animationQuality`.
- Textos de interfaz en español.
- Mantener actualizados README, ROADMAP, PROJECT_CONTEXT, ARCHITECTURE y CHANGELOG al cerrar cada fase.
