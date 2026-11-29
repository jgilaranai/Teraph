# CLAUDE.md — Guía para trabajar en TERAPH

## Comandos
- `npm run dev`: servidor de desarrollo (puerto 5200; si está ocupado, Vite usa el siguiente).
- `npm run check`: typecheck + lint + formato + tests + build. **Obligatorio antes de cerrar una fase.**
- `npm run test:e2e`: Playwright + axe con el Chrome local (puerto 5300, `--bypass-lock`).
- `npm run lint:setup`: instala ESLint aislado en `tools/lint` (una vez).
- Node requerido: `^22.22.0 || ^24.0.0 || >=26.0.0`.

## Reglas del proyecto
- **Coste 0 €** salvo autorización expresa. No añadir servicios de pago ni llamadas a APIs externas.
- **No avanzar de fase sin autorización** (IA real, 3D, móvil): ver ROADMAP.md.
- **Nunca** poner claves de API en el frontend. La IA real irá detrás de un backend propio (docs/BACKEND_CONTRACT.md).
- Todas las respuestas simuladas deben llevar `simulated: true` y mostrarse con `SimulationBadge`. No se puede ofrecer un «modo IA real» mientras `REAL_AI_AVAILABLE = false`.
- Los asistentes siempre se identifican como IA. Héctor no es policía.
- **Privacidad:** las conversaciones de especialistas con `sensitiveDomain` nunca se persisten. Solo `persistableConversations()` decide qué llega a disco. Toda acción destructiva pasa por `confirmAction()`.
- **Seguridad:** `services/safety` es independiente de las emociones. El analizador emocional no es diagnóstico ni mecanismo de emergencia.
- No instalar dependencias de fases futuras (Three.js, Supabase, Capacitor…) hasta que toque. No actualizar dependencias en bloque.

## Dónde va cada cosa
- Nuevo especialista → `src/config/assistants.ts` (incluido `sensitiveDomain` y `expressiveness`) + banco en `src/services/ai/mockResponses.ts`.
- Nuevo proveedor de IA → implementar `AIProvider` (`src/core/interfaces/AIProvider.ts`) y registrarlo en `src/services/ai/index.ts`.
- Nueva capacidad de plataforma → interfaz en `src/core/interfaces/platform.ts` e implementación en `src/platform/web`.
- Avatares → `AvatarEngine.tsx` decide SVG o 3D (`canUseThree`). Motor 3D en `features/avatars/three/` (lógica pura separada de `ThreeAvatar.tsx`). Estado facial común en `expression.ts`; mapeo 3D en `rig/`.
- Modelos 3D → `public/models/<id>.glb` con los nombres exactos de `REQUIRED_MORPH_TARGETS` y `REQUIRED_CLIPS` (lo valida `glbAsset.test.ts`). El de Sofía es **provisional**: nunca presentarlo como definitivo. Regenerarlo con `npm run avatar:build`.
- Avatar Lab → `features/avatar-lab/`, solo con `import.meta.env.DEV`.
- Personajes del usuario → `features/characters/` (catálogo y reglas en `characterOptions.ts`) + `stores/characterStore.ts`. Un personaje siempre hereda el protocolo y la privacidad de su rol base.
- Nunca más de una escena 3D a la vez: las miniaturas y tarjetas siempre en SVG.
- Colores, radios, sombras y animaciones → tokens en `src/styles/index.css` (`@theme`). Mantener contraste ≥ 4,5:1 (lo vigila el E2E de axe).
- Emociones → léxico en `src/services/emotion/LexiconEmotionAnalyzer.ts`, gestos en `EMOTION_TARGETS` (`features/avatars/expression.ts`), expresividad por especialista en `src/config/assistants.ts`.
- Riesgo y emergencias → `src/services/safety/index.ts` + `SafetyBanner`.
- Privacidad y datos → `src/config/privacy.ts`, `src/stores/dataControl.ts`.
- Navegación → `src/config/navigation.ts` (la comparten sidebar y bottom nav).

## Convenciones
- TypeScript estricto (`noUncheckedIndexedAccess` activado). Alias `@/` → `src/`.
- La lógica de negocio no consulta el tamaño de pantalla; solo los layouts usan `useLayoutMode()`.
- El motor de conversación es el único que escribe en `sessionStore`, y solo si es el propietario (`ownerId`).
- Las animaciones en bucle se hacen con CSS; las transiciones, con Motion. Hay que respetar `reduceMotion` y `animationQuality`.
- Textos de interfaz en español. Formato con Prettier.
- Mantener actualizados README, ROADMAP, PROJECT_CONTEXT, ARCHITECTURE y CHANGELOG al cerrar cada fase.
