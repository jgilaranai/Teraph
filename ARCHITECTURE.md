# Arquitectura de TERAPH

## Principios

1. **La interfaz no conoce los servicios concretos.** Los componentes hablan con interfaces (`AIProvider`, `PlatformServices`) y nunca con OpenAI, el micrófono o `localStorage` directamente.
2. **La lógica no depende del tamaño de pantalla.** Solo los *layouts* consultan `useLayoutMode()`. Los stores, el motor de conversación y la configuración de especialistas funcionan igual en desktop y en móvil.
3. **Todo lo de plataforma va detrás de adaptadores.** La web implementa `src/platform/web`. Capacitor (iOS/Android) aportará `src/platform/capacitor` con el mismo contrato.
4. **Configuración antes que código.** Añadir un especialista consiste en añadir un objeto en `config/assistants.ts` y su banco de respuestas demo.

## Capas

```
┌────────────────────────── UI ──────────────────────────┐
│ layouts/ (desktop, responsive)   features/*  (páginas) │
│ components/ui (sistema de diseño)                      │
├──────────────────── Estado / Lógica ───────────────────┤
│ stores/ (Zustand)   features/conversations/            │
│                     useConversationEngine (orquestador)│
├────────────────────── Servicios ───────────────────────┤
│ services/ai (AIProvider → MockAIProvider)              │
│ services/audio (fachada de voz y sonidos)              │
│ services/storage (persistencia vía adaptador)          │
├─────────────────────── Plataforma ─────────────────────┤
│ platform/web  →  (futuro) platform/capacitor           │
├──────────────────────── Núcleo ────────────────────────┤
│ core/types · core/interfaces · core/constants          │
│ config/ (especialistas, navegación, datos demo)        │
└────────────────────────────────────────────────────────┘
```

Las capas inferiores no importan nada de las superiores.

## Estructura de carpetas

```
src/
├── app/              Entrada, App y router (pantallas con carga diferida)
├── components/       UI reutilizable (Button, Switch, Slider, Logo, ErrorBoundary…)
├── layouts/
│   ├── desktop/      DesktopLayout + Sidebar
│   └── responsive/   useLayoutMode + BottomNav (base móvil)
├── features/
│   ├── welcome/      Pantalla de bienvenida
│   ├── home/         Dashboard
│   ├── assistants/   Listado, tarjeta y perfil de especialista
│   ├── conversations/ Sala, ChatPanel, historial y motor de conversación
│   ├── avatars/      AvatarEngine, SvgAvatar, EnvironmentScene
│   ├── memory/       Gestión de memoria (demo)
│   └── settings/     Configuración
├── core/
│   ├── types/        Tipos de dominio
│   ├── interfaces/   AIProvider y adaptadores de plataforma
│   ├── providers/    SettingsEffects (tema, contraste, movimiento)
│   └── constants/    Rutas, breakpoints, textos legales
├── services/         ai/ · audio/ · storage/
├── platform/web/     Implementación web de los adaptadores
├── config/           assistants.ts · navigation.ts · demoData.ts
├── hooks/            Utilidades (formato de fechas, ids)
├── stores/           settings · ui · conversations · session · memory
├── styles/           index.css (design tokens)
└── tests/            Tests unitarios (Vitest)
```

`welcome/` y `home/` son *features* adicionales a la estructura propuesta, para que cada pantalla viva en su propio módulo.

## Flujo de una conversación

```
ChatPanel / micrófono
      │ send(texto)
      ▼
useConversationEngine ──► conversationStore (añade mensaje del usuario)
      │
      ├─► AIProvider.generate(request, callbacks, AbortSignal)
      │      onThinking → sessionStore.avatarState = 'thinking'
      │      onStart    → 'speaking' + mensaje vacío en streaming
      │      onToken    → actualiza mensaje, subtítulo y mouthOpen (lip-sync)
      │
      ├─► audioService.speak() (voz local del navegador, opcional)
      └─► 'idle'   (o 'error' → aviso → 'idle')
```

- `sessionStore` es efímero: guarda el estado del avatar, el subtítulo, el error y `mouthOpen`.
- `conversationStore` se persiste mediante el adaptador de almacenamiento. Respeta la opción «Guardar historial».

## Sistema de IA

```ts
interface AIProvider {
  id: string; label: string; simulated: boolean
  generate(req: AIRequest, cb?: AIStreamCallbacks, signal?: AbortSignal): Promise<AIResponse>
}
```

- **MockAIProvider** (actual) elige la respuesta por palabras clave sin distinguir acentos, simula el tiempo de pensamiento, emite las palabras en streaming y admite cancelación. Todas sus respuestas llevan `simulated: true` y la interfaz las marca con la insignia «Simulación».
- **OpenAIProvider** (futuro) se registrará en `services/ai/index.ts`. Llamará a un **backend propio**, por ejemplo una Supabase Edge Function, que es quien guarda la clave. **Nunca habrá claves de API en el frontend.**
- Las instrucciones de sistema de cada especialista ya existen en `config/assistants.ts` (`aiInstructions` y `protocol`).

## Sistema de avatares

`AvatarEngine` es la fachada que usa toda la UI:

```tsx
<AvatarEngine assistant={a} state="speaking" mouthOpen={0.6} quality="high" renderer="svg" />
```

- **Renderizadores intercambiables** (`RENDERERS`): hoy `svg`. El futuro `three` será un componente React Three Fiber, cargado de forma diferida, que reciba las mismas `AvatarRendererProps` y cargue `avatar.model.url` (GLB/GLTF).
- **Capacidades declaradas** (`AvatarCapabilities`): el SVG implementa respiración, parpadeo, movimiento de cabeza y cuerpo, expresiones, lip-sync básico y animaciones de escucha, pensamiento y conversación. Los gestos quedan para el 3D.
- **Estados:** `idle | listening | thinking | speaking | error`. Cada uno tiene su expresión (cejas, mirada, sonrisa, inclinación) y su efecto (halo, anillos pulsantes, anillo giratorio, ondas de audio o halo rosado).
- **Lip-sync:** el motor calcula `mouthOpen` (0 a 1) según las vocales de cada palabra. Con audio real se sustituirá por visemas o por la amplitud del audio, sin tocar la UI.
- Todo se renderiza en el dispositivo, sin servidores de renderizado.

## Sistema emocional

```
texto del usuario ──► EmotionAnalyzer.analyze() ──► { userEmotion, avatarEmotion, intensity }
 (borrador o mensaje)      (services/emotion)               │
                                                            ▼
                          sessionStore: emotion · emotionIntensity · reactionId
                                                            │
                                                            ▼
                     AvatarEngine: intensidad × expressiveness del especialista
                                                            │
                                                            ▼
                     SvgAvatar: mezcla la emoción con la expresión del estado
```

- **El avatar no imita, responde:** tristeza → empatía · ansiedad → preocupación · enfado → calma · alegría → calidez · duda → interés · urgencia → seriedad.
- **Mientras escribes** (con 350 ms de espera) el avatar pasa a «atento» y reacciona si detecta una emoción. Al enviar, la emoción se mantiene durante Pensando y Hablando y vuelve a neutral unos 9 s después.
- En **Error** manda la expresión del estado. En **Pensando** la emoción pesa al 70 % y no mueve la mirada.
- Un cambio de emoción relevante incrementa `reactionId`, lo que dispara un **asentimiento** breve.
- **Futuro:** `EmotionAnalyzer` es una interfaz. Con IA real, la emoción podrá venir del propio modelo (`AIResponse.meta.emotion`) y en 3D se traducirá a *morph targets* faciales.

## Estrategia de adaptación móvil

| Hoy (desktop) | Móvil (fase futura) | Qué lo permite |
|---|---|---|
| Sidebar | Navegación inferior | `NAV_ITEMS` compartido y `BottomNav` ya implementado (< 760 px) |
| ChatPanel lateral redimensionable | Pantalla o hoja desplegable | `ChatPanel` recibe el motor por props y ya tiene `variant: 'side' \| 'sheet'` |
| Avatar en escenario | Avatar a pantalla completa | `AvatarEngine` ocupa el 100 % de su contenedor |
| Controles con ratón | Gestos táctiles | Botones grandes (`size="xl"`); la lógica está en el motor, no en los eventos |
| Calidad configurable | Calidad según el dispositivo | `AnimationQuality` + `prefers-reduced-motion` |
| Adaptadores web | Adaptadores Capacitor | `PlatformServices` |

Empaquetado previsto: PWA primero y después Capacitor (iOS/Android) sobre el mismo código.

## Decisiones técnicas

- **Tailwind v4 con `@theme`**: los tokens de diseño viven en CSS y los temas sobrescriben variables. No hay archivo de configuración de JavaScript.
- **Zustand** con `persist` sobre el adaptador de plataforma: estado global sin boilerplate y fácil de mover a Supabase.
- **Motion** para transiciones y animación de rutas SVG (cejas, boca). Las animaciones en bucle (respiración, parpadeo) usan **CSS**, que es más barato.
- **Fuente Inter empaquetada** (`@fontsource-variable/inter`): sin peticiones a terceros.
- **Carga diferida** de cada pantalla y separación de librerías (`react`, `motion`, `vendor`) en el build.
- **Tests con Vitest.** En Windows, `npm test` usa `scripts/run-tests.mjs` para normalizar la letra de unidad: con `c:\` en minúscula, Vitest carga módulos duplicados.
