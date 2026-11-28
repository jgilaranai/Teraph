# TERAPH Desktop 0.1 — Informe para auditoría técnica y visual

> Versión auditada: **0.1.1** (Desktop 0.1 + reacciones emocionales de los avatares)
> Fecha del informe: 2026-11-28
> Alcance: prototipo web navegable con conversaciones **simuladas**. Sin IA real, sin backend y con 0 € de coste.

## Índice
1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Cómo ejecutar el proyecto](#2-cómo-ejecutar-el-proyecto)
3. [Tecnologías y versiones](#3-tecnologías-y-versiones)
4. [Arquitectura actual](#4-arquitectura-actual)
5. [Estructura de carpetas](#5-estructura-de-carpetas)
6. [Funcionalidades implementadas](#6-funcionalidades-implementadas)
7. [Resultados de las pruebas](#7-resultados-de-las-pruebas)
8. [Errores y limitaciones conocidos](#8-errores-y-limitaciones-conocidos)
9. [Decisiones técnicas](#9-decisiones-técnicas)
10. [Preparación para la adaptación móvil](#10-preparación-para-la-adaptación-móvil)
11. [Funcionalidades pendientes](#11-funcionalidades-pendientes)
12. [Recomendaciones de mejora](#12-recomendaciones-de-mejora)
13. [Capturas de pantalla](#13-capturas-de-pantalla)
14. [Contenido del ZIP](#14-contenido-del-zip)

---

## 1. Resumen ejecutivo

TERAPH es un ecosistema de seis asistentes de IA especializados (apoyo emocional, orientación jurídica, seguridad ciudadana, información sanitaria, educación financiera y asistencia personal). Cada uno está representado por un personaje animado con personalidad, entorno visual y protocolos propios.

Estado de la versión 0.1.1:

| Criterio de aceptación (fase 01) | Estado |
|---|---|
| La app se ejecuta en el ordenador | ✅ `npm run dev` |
| Las 7 pantallas son navegables | ✅ Bienvenida, Dashboard, Perfil de especialista, Sala, Historial, Memoria, Configuración (más el listado de especialistas) |
| 6 especialistas disponibles | ✅ |
| Identidad visual diferenciada | ✅ Color, avatar, vestimenta y entorno propios |
| Conversaciones simuladas | ✅ `MockAIProvider` con streaming |
| Estados y animaciones de avatar | ✅ Idle, Listening, Thinking, Speaking y Error, más reacciones emocionales |
| Menú lateral funcional | ✅ Contraíble |
| Panel de conversación funcional | ✅ Ocultable y redimensionable |
| Historial de demostración | ✅ Buscar, filtrar, abrir y eliminar |
| Arquitectura preparada para móvil | ✅ Ver §10 |
| TypeScript y build correctos | ✅ Ver §7 |
| Sin gasto adicional | ✅ No hay servicios externos ni llamadas de red de pago |

## 2. Cómo ejecutar el proyecto

```bash
npm install
npm run dev          # http://localhost:5200 (si el puerto está ocupado, Vite usa el siguiente)
npm run typecheck    # TypeScript
npm test             # Vitest
npm run build        # build de producción en dist/
```

Requisitos: Node.js ≥ 20 (probado con **Node 26.13.1** y **npm 11.20.0** en Windows 10).

Pruebas manuales recomendadas en la sala (`/sala/sofia`):
- Escribir un mensaje: el avatar pasa por *Pensando → Hablando → En espera*.
- Escribir sin enviar *«Me siento muy triste»*: el avatar reacciona con empatía antes de que se envíe.
- Pulsar el micrófono: estado *Escuchando*. Es simulado y envía una pregunta de ejemplo.
- Escribir `/error`: estado *Error*.

## 3. Tecnologías y versiones

Versiones **instaladas realmente** (`node_modules`):

| Paquete | Versión | Uso |
|---|---|---|
| react / react-dom | 19.3.1 | UI |
| react-router | 8.5.3 | Enrutado (`createBrowserRouter`) |
| zustand | 5.1.0 | Estado global (+ `persist`) |
| motion | 14.14.0 | Animaciones (sucesor de Framer Motion) |
| lucide-react | 1.83.0 | Iconos |
| @fontsource-variable/inter | 5.3.0 | Tipografía Inter empaquetada (sin CDN) |
| vite | 8.4.0 | Bundler y servidor de desarrollo |
| @vitejs/plugin-react | 6.3.0 | JSX/HMR |
| typescript | 7.0.2 | Tipado estricto |
| tailwindcss / @tailwindcss/vite | 4.3.5 | Estilos con tokens `@theme` |
| vitest | 5.1.2 | Tests unitarios |

**No instaladas a propósito** (fases futuras): Three.js, React Three Fiber, Supabase, Capacitor, SDK de OpenAI y PWA.

Tamaño del código: **59 archivos** en `src/`, unas **5.100 líneas** de TS/TSX y 136 de CSS.

## 4. Arquitectura actual

Arquitectura en capas. Las capas inferiores nunca importan de las superiores:

```
UI ............ layouts/ (desktop, responsive) · features/* (pantallas) · components/ui
Lógica ........ stores/ (Zustand) · features/conversations/useConversationEngine (orquestador)
Servicios ..... services/ai (AIProvider) · services/emotion (EmotionAnalyzer) · services/audio · services/storage
Plataforma .... platform/web  → (futuro) platform/capacitor
Núcleo ........ core/types · core/interfaces · core/constants · config/
```

### Contratos clave
- **`AIProvider`** (`src/core/interfaces/AIProvider.ts`): `generate(request, callbacks{onThinking,onStart,onToken}, AbortSignal)`. La única implementación actual es `MockAIProvider`. Un `OpenAIProvider` futuro llamará a un backend propio; **nunca habrá claves en el frontend**.
- **`PlatformServices`** (`src/core/interfaces/platform.ts`): adaptadores de almacenamiento, micrófono, reconocimiento de voz, síntesis de voz, audio y notificaciones. La implementación web está en `src/platform/web`.
- **`EmotionAnalyzer`** (`src/core/interfaces/EmotionAnalyzer.ts`): analizador léxico local en español. Se podrá sustituir por la emoción que devuelva el modelo.
- **`AvatarEngine`** (`src/features/avatars/AvatarEngine.tsx`): fachada con renderizadores intercambiables (`RENDERERS`: hoy `svg`; `three` está reservado) y capacidades declaradas (`AvatarCapabilities`).

### Flujo de una conversación
```
ChatPanel / micrófono → useConversationEngine.send(text)
  → conversationStore.addMessage(user)
  → EmotionAnalyzer.analyze(text) → sessionStore.emotion (reacción del avatar)
  → AIProvider.generate(...)
       onThinking → avatarState = 'thinking'
       onStart    → 'speaking' + mensaje en streaming
       onToken    → contenido, subtítulo y mouthOpen (lip-sync por vocales)
  → 'idle'  (o 'error' → aviso → 'idle');  la emoción vuelve a neutral unos 9 s después
```

### Estado global (Zustand)
| Store | Persistido | Contenido |
|---|---|---|
| `settingsStore` | sí | tema, voz, volumen, accesibilidad, emociones, privacidad |
| `uiStore` | sí | menú contraído, panel de chat abierto y su ancho |
| `conversationStore` | sí (si «Guardar historial» está activo) | conversaciones y mensajes |
| `memoryStore` | sí | memoria de demostración |
| `sessionStore` | no | estado del avatar, subtítulo, error, `mouthOpen`, emoción |

La persistencia usa `localStorage` **a través del adaptador** de plataforma, con prefijo `teraph:`.

## 5. Estructura de carpetas

```
Teraph/
├── index.html · package.json · vite.config.ts · tsconfig*.json
├── scripts/run-tests.mjs          Lanzador de Vitest (corrige la letra de unidad en Windows)
├── public/teraph.svg
├── review/                        Material de esta auditoría (capturas + salida de comprobaciones)
├── README.md · ARCHITECTURE.md · ROADMAP.md · PROJECT_CONTEXT.md · CHANGELOG.md · CLAUDE.md
└── src/
    ├── app/            main.tsx, App.tsx, router.tsx (pantallas con React.lazy)
    ├── components/     Logo, PageLoader, ErrorBoundary, ui/ (Button, IconButton, Switch, Slider, Segmented, Tag, badges…)
    ├── config/         assistants.ts (6 especialistas), navigation.ts, demoData.ts
    ├── core/
    │   ├── types/      assistant, conversation, avatar, memory, emotion
    │   ├── interfaces/ AIProvider, platform, EmotionAnalyzer
    │   ├── providers/  SettingsEffects (tema, contraste, escala de texto, movimiento)
    │   └── constants/  rutas, breakpoints, textos legales
    ├── features/
    │   ├── welcome/        Pantalla de bienvenida
    │   ├── home/           Dashboard
    │   ├── assistants/     Listado, tarjeta y perfil
    │   ├── conversations/  Sala, ChatPanel, Historial, useConversationEngine
    │   ├── avatars/        AvatarEngine, SvgAvatar, EnvironmentScene, types
    │   ├── memory/         Memoria
    │   └── settings/       Configuración
    ├── hooks/          format.ts (fechas relativas, saludo), uid.ts
    ├── layouts/        desktop/ (DesktopLayout, Sidebar) · responsive/ (useLayoutMode, BottomNav)
    ├── platform/       index.ts + web/ (adaptadores)
    ├── services/       ai/ (MockAIProvider, mockResponses) · emotion/ · audio/ · storage/
    ├── stores/         settings, ui, conversation, session, memory
    ├── styles/         index.css (design tokens Tailwind v4)
    └── tests/          mockProvider.test.ts, emotion.test.ts
```

## 6. Funcionalidades implementadas

**Pantallas**
- **Bienvenida:** animación de marca (logo trazado, letras con desenfoque, equipo de avatares) y botón de acceso.
- **Dashboard:** saludo según la hora, 4 acciones rápidas, selector y filtro de especialistas, 6 tarjetas con hover, conversaciones recientes y preguntas recomendadas.
- **Perfil de especialista:** avatar en su entorno, personalidad, capacidades, limitaciones, ejemplos de preguntas y protocolo (escalado a 112/024).
- **Sala de conversación:**
  - avatar grande con entorno propio, subtítulos, micrófono simulado, volumen y silencio, botón de escribir y pantalla completa;
  - cambio de especialista, indicador de estado con etiqueta de emoción y aviso de error;
  - panel de chat lateral **redimensionable** (arrastre o teclado) y **ocultable**, con sugerencias, streaming, botón de detener e indicador de actividad.
- **Historial:** búsqueda (títulos y mensajes, sin distinguir acentos), filtros por especialista con contadores, apertura de conversaciones, eliminación con confirmación y botón «restaurar demo».
- **Memoria (solo interfaz):** activación global y compartida, interruptor por especialista, elementos por ámbito, borrado individual, por ámbito y total. Solo datos ficticios.
- **Configuración:** perfil (nombre opcional), tema Noche/Claro, voz del navegador (local, gratuita), velocidad, volumen, sonidos de interfaz, calidad de animación, expresiones emocionales, accesibilidad (reducir movimiento, alto contraste, subtítulos, tamaño de texto), privacidad y «Sobre TERAPH».

**Avatares (`SvgAvatar`)**: personajes SVG originales con rasgos, peinado, vestimenta y accesorios distintos.
- Movimiento: respiración, parpadeo, ligera flotación y movimiento de cabeza.
- Expresiones por estado y lip-sync aproximado por vocales.
- Efectos de estado: halo, anillos pulsantes, anillo giratorio, ondas de voz y halo de error.

**Reacciones emocionales (0.1.1)**
- Análisis local del texto mientras se escribe y al enviar. El avatar responde con empatía, preocupación, calma, calidez, interés, seriedad o atención.
- Asentimiento breve y expresividad distinta según la personalidad de cada especialista.
- El simulador antepone una frase de reconocimiento cuando la emoción es clara.

**Ética y seguridad en la interfaz**
- Todos los personajes se presentan como IA y todas las respuestas llevan la insignia «Simulación».
- Héctor declara explícitamente que no es policía.
- Hay avisos de que nada de lo que dicen es asesoramiento profesional.

## 7. Resultados de las pruebas

Ejecutadas el **2026-11-28 a las 21:14** (salida completa en `review/checks.txt`):

| Comprobación | Comando | Resultado |
|---|---|---|
| TypeScript (estricto, `noUncheckedIndexedAccess`) | `npm run typecheck` | ✅ 0 errores (código de salida 0) |
| Tests unitarios | `npm test` | ✅ **23/23** tests, 2 archivos, 1,2 s |
| Build de producción | `npm run build` | ✅ en 575 ms, sin avisos |
| Vulnerabilidades | `npm audit` | ✅ 0 vulnerabilidades |

**Cobertura de los tests** (unitarios, sin pruebas de interfaz):
- `mockProvider.test.ts` (9): ciclo thinking → start → tokens, marca `simulated`, `/error`, cancelación con `AbortSignal`, mensaje vacío, coincidencia sin acentos, fallback, integridad de los 6 especialistas, que Héctor no se presente como policía y lip-sync.
- `emotion.test.ts` (14): las 6 emociones, acentos y mayúsculas, negaciones, texto neutro, prioridad de la urgencia, intensificadores, emojis, reconocimiento en la respuesta y respuesta cálida a un agradecimiento.

**Tamaño del build** (gzip): `react` 96,6 kB · `motion` 57,5 kB · código propio (`index`) 11,0 kB · CSS 9,0 kB. Cada pantalla es un chunk de 0,4 a 7,3 kB.

**Pruebas visuales:** se hicieron con Chrome headless controlado por el DevTools Protocol, en tiempo real, a 1920×1080, 1600×900, 1440×900, 1366×768, 1280×720, 1100×760 y 420×860. Durante el desarrollo se detectaron y corrigieron:
- desbordamiento de columnas en el Dashboard;
- deslizadores a ancho completo en Configuración;
- contraste de los textos de acento en el tema claro;
- color de la burbuja de error;
- párpado de «ojos sonrientes»;
- desbordamiento de la cabecera de la sala.

## 8. Errores y limitaciones conocidos

**Errores o comportamientos a revisar**

| # | Descripción | Impacto | Ubicación |
|---|---|---|---|
| E1 | En Windows, si la ruta empieza por `c:\` en minúscula, Vitest carga módulos duplicados («failed to find the current suite»). Se evita con `scripts/run-tests.mjs`; `npx vitest` directo puede fallar. | Bajo (solo tests) | `scripts/run-tests.mjs` |
| E2 | La voz del navegador (si se activa) habla **al terminar** el streaming, así que no va sincronizada con el lip-sync. | Bajo | `useConversationEngine.ts` |
| E3 | Con «Guardar historial» desactivado se persiste una lista vacía: al recargar se pierden también las conversaciones de demostración. | Bajo (por diseño, pero sorprende) | `conversationStore.ts` (`partialize`) |
| E4 | El interruptor «Modo de demostración» solo cambia la etiqueta del perfil; no hay modo «no demo» porque no existe IA real. | Informativo | `settingsStore.ts` |
| E5 | La emoción del último mensaje puede seguir visible unos segundos si se pulsa el micrófono justo después (la etiqueta convive con «Escuchando»). | Muy bajo | `useConversationEngine.ts` |
| E6 | `NotificationAdapter` está implementado pero ninguna pantalla lo usa todavía. | Informativo | `platform/web` |
| E7 | La pantalla de error global (`ErrorBoundary`) recarga a `/inicio` con `location.assign`, en lugar de navegar con el router. | Bajo | `ErrorBoundary.tsx` |

**Limitaciones del prototipo**
- **IA y voz:** todas las respuestas están predefinidas (palabras clave y fallbacks); no hay comprensión real. El micrófono no captura audio: simula 2,6 s de escucha y envía una pregunta sugerida.
- **Análisis emocional:** léxico en español, sin contexto ni detección de ironía. Puede fallar con frases complejas.
- **Datos:** solo `localStorage` (por navegador); no hay cuentas, sincronización ni cifrado. La memoria es una interfaz con datos ficticios.
- **Visual:** los avatares SVG son provisionales (no 3D). Las «calidades» Alta y Media apenas difieren (Media solo desactiva la flotación). En el tema claro, los escenarios de los avatares siguen oscuros (decisión estética, revisable).
- **Calidad del código:** no hay ESLint/Prettier ni tests de componentes o E2E, y no se ha pasado ninguna auditoría automática de accesibilidad (axe/Lighthouse).
- **Control de versiones:** el repositorio Git está inicializado, pero **sin commits** (falta configurar la identidad de Git).

## 9. Decisiones técnicas

| Decisión | Motivo |
|---|---|
| Tailwind v4 con tokens en `@theme` (CSS) | Una sola fuente de verdad; los temas solo sobrescriben variables |
| Zustand + `persist` sobre un adaptador | Poco código; migrable a Supabase o almacenamiento nativo |
| Interfaces (`AIProvider`, `PlatformServices`, `EmotionAnalyzer`) | Cambiar de implementación sin tocar la UI |
| `useConversationEngine` como orquestador | La lógica de conversación se reutiliza tal cual en móvil |
| Avatares SVG con renderizador intercambiable | Cero coste y renderizado local; listo para el 3D |
| Bucles en CSS y transiciones con Motion | Rendimiento: CSS para lo continuo, Motion para lo interactivo |
| Lip-sync por vocales del texto | Funciona sin audio; se sustituirá por visemas o amplitud |
| Emoción de **respuesta** en lugar de espejo | Tristeza → empatía (no tristeza); enfado → calma |
| Análisis emocional local | Privacidad y 0 €; nada sale del dispositivo |
| Carga diferida por pantalla y chunks de librerías separados | Código propio inicial ~11 kB gzip |
| Inter empaquetada | Sin peticiones a terceros (privacidad y funcionamiento sin conexión) |
| Puerto 5200 | El 5190 lo usaba otro proyecto del equipo |

## 10. Preparación para la adaptación móvil

| Desktop hoy | Móvil futuro | Qué lo permite |
|---|---|---|
| Menú lateral | Navegación inferior | `NAV_ITEMS` compartido; `BottomNav` **ya funciona** por debajo de 760 px |
| Chat lateral redimensionable | Pantalla o hoja desplegable | `ChatPanel` recibe el motor por props y tiene `variant: 'side' \| 'sheet'` |
| Avatar en escenario | Avatar a pantalla completa | `AvatarEngine` ocupa el 100 % de su contenedor |
| Ratón | Gestos táctiles | Botones grandes (64 px el micrófono); la lógica no depende de eventos de ratón |
| Calidad configurable | Calidad por dispositivo | `AnimationQuality` + `prefers-reduced-motion` |
| Adaptadores web | Capacitor (iOS/Android) | Mismo contrato `PlatformServices` |
| SVG | Modelos GLB reutilizables | `avatar.model` en la configuración y `RENDERERS.three` reservado |

La lógica de negocio (stores, motor, configuración y servicios) **no consulta el tamaño de pantalla**. Solo los layouts usan `useLayoutMode()`. Incluye `viewport-fit=cover` y `safe-area-inset-bottom`.

## 11. Funcionalidades pendientes

Según `ROADMAP.md`; cada fase requiere autorización previa:
1. **Fase 02 — Avatares 3D** (0 €): React Three Fiber, GLB con esqueleto y morph targets, gestos.
2. **Fase 03 — IA real:** backend propio (Supabase Edge Functions) y `OpenAIProvider` (Responses API) con protocolos de seguridad por especialista y control de costes.
3. **Fase 04 — Voz en tiempo real:** Realtime API, reconocimiento y síntesis reales, lip-sync por visemas.
4. **Fase 05 — Cuentas y memoria real:** autenticación, memoria cifrada con consentimiento y sincronización.
5. **Fase 06 — Móvil:** PWA y después Capacitor.

## 12. Recomendaciones de mejora

**Prioridad alta (antes de la fase de IA real)**
1. Añadir **ESLint** (con `react-hooks`) y Prettier, y una CI básica (typecheck, test y build).
2. **Tests de componentes** (Testing Library) del motor de conversación y del ChatPanel, y algún **E2E** (Playwright) de los flujos principales.
3. **Auditoría de accesibilidad** con axe/Lighthouse: foco en el selector de especialistas, `aria-live` de subtítulos y contraste del tema claro.
4. Diseñar ya el **contrato del backend** de IA (endpoints, streaming SSE, errores, límites) y la **detección de riesgo** (autolesiones, emergencias) en el servidor, no solo en el cliente.
5. Hacer el primer **commit** y etiquetar `v0.1.1`.

**Prioridad media**
6. Sincronizar la voz con el streaming (hablar por frases) y unificar lip-sync y audio.
7. Revisar E3: separar «no guardar historial» de «borrar demo».
8. Diferenciar mejor las calidades de animación y bajar la calidad automáticamente según el FPS medido.
9. Añadir la PWA (manifest e iconos) antes de Capacitor.
10. Ampliar el léxico emocional o, con IA real, obtener la emoción del modelo (`AIResponse.meta.emotion`).

**Prioridad baja**
11. Internacionalización (los textos están en español dentro de los componentes).
12. Hacer que `ErrorBoundary` navegue con el router.
13. Escenarios de avatar adaptados al tema claro.

## 13. Capturas de pantalla

Carpeta `review/screenshots/`, **1920 × 1080**, navegador limpio (sin datos personales):

| Archivo | Contenido |
|---|---|
| `01-bienvenida.png` | Pantalla de bienvenida |
| `02-inicio-dashboard.png` | Dashboard |
| `03-especialistas.png` | Listado de especialistas |
| `04-perfil-sofia.png` · `05-perfil-hector.png` | Perfiles de especialista |
| `06-sala-estado-idle.png` | Sala, estado Idle |
| `07-sala-estado-thinking.png` | Estado Thinking |
| `08-sala-estado-speaking.png` | Estado Speaking con subtítulos |
| `09-sala-estado-listening.png` | Estado Listening (micrófono simulado) |
| `10-sala-estado-error.png` | Estado Error (`/error`) |
| `11-emocion-empatia-sofia.png` | Reacción emocional: empatía (mientras se escribe) |
| `12-emocion-calidez-nora.png` | Reacción emocional: calidez |
| `13-emocion-preocupacion-elena.png` | Reacción emocional: preocupación |
| `14-historial.png` | Historial |
| `15-memoria.png` | Memoria |
| `16-configuracion.png` · `17-configuracion-2.png` | Configuración |
| `18-tema-claro-inicio.png` | Tema claro |

## 14. Contenido del ZIP

**Incluido:** `src/`, `public/`, `scripts/`, `review/` (capturas y `checks.txt`), los archivos de configuración (`package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `.gitignore`) y toda la documentación.

**Excluido:** `node_modules/`, `dist/` (se regenera con `npm run build`), `.git/`, archivos `.env*`, cachés (`node_modules/.tmp`, `.vite`), perfiles temporales del navegador y la configuración local de Claude.

Comprobación de secretos: el proyecto **no contiene claves de API, tokens ni credenciales**, porque no usa servicios externos. Tampoco contiene datos personales: el nombre de usuario es opcional y no viene relleno, y los datos de demostración son ficticios.
