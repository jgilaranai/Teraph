# TERAPH

> «Tu equipo de asistentes, siempre contigo»

TERAPH es un ecosistema de asistentes virtuales especializados, representados por personajes animados con personalidad, voz, conocimientos y comportamiento propios. En lugar de un chatbot genérico, el usuario elige al especialista adecuado para cada necesidad.

**Estado actual: TERAPH Desktop 0.2.4**: Sofía V3 con clips emocionales, conversar con tus personajes, TERAPH 3D ENGINE modular, Avatar Studio y Estudio de personajes, con Sofía como **prototipo 3D provisional**. Prototipo navegable en **modo demostración**: las respuestas y el micrófono son **simulados**. No hay IA real ni servicios de pago (coste: 0 €).

- **Avatar 3D:** Sofía se muestra en 3D en la sala (Three.js, renderizado en tu equipo). Su modelo es **provisional**, no el diseño final. Sin WebGL, o si algo falla, se usa el avatar 2D. En Configuración → «Tipo de avatar» eliges Automático, 3D o 2D, y con «Escenario 3D» ves la consulta de Sofía.
- **Estudio de personajes:** apartado «Personajes» (`/personajes`). Crea tus propios personajes sobre uno de los seis roles, con vista previa en vivo, y pulsa «Hablar» para conversar con ellos. Responden con los conocimientos, límites y privacidad de su rol base. Se guardan solo en tu dispositivo.
- **Avatar Studio (desarrollo):** `npm run dev` → `http://localhost:5200/dev/avatar-studio`. Ver [AVATAR_STUDIO_GUIDE.md](AVATAR_STUDIO_GUIDE.md).

## Especialistas

| Asistente | Especialidad | Color | ¿Se guarda el historial? |
|---|---|---|---|
| Sofía | Apoyo emocional | Lavanda | No (siempre temporal) |
| Adrián | Orientación jurídica | Azul | No (siempre temporal) |
| Héctor | Seguridad ciudadana (no es policía) | Azul oscuro | Sí, si el historial está activado |
| Elena | Información sanitaria | Turquesa | No (siempre temporal) |
| Daniel | Educación financiera | Verde | Sí, si el historial está activado |
| Nora | Asistente personal | Violeta | Sí, si el historial está activado |

- Todos se identifican como inteligencias artificiales. Ninguna respuesta es asesoramiento profesional.
- Ante mensajes de riesgo, TERAPH muestra recursos de ayuda (112, 024, 016) mediante un detector **independiente** del sistema emocional.

## Requisitos

- **Node.js `^22.22.0 || ^24 || >=26`**. Lo exigen las dependencias instaladas: React Router 8 necesita ≥ 22.22 y Vitest 5 no admite Node 23 ni 25. Recomendado: **Node 24 LTS** (`.nvmrc`).
- npm ≥ 10.
- Google Chrome instalado, solo para las pruebas E2E.

## Instalación y ejecución

```bash
npm install
npm run lint:setup   # una vez: instala ESLint aislado (tools/lint)
npm run dev          # http://localhost:5200
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | TypeScript + build de producción en `dist/` |
| `npm run typecheck` | Solo tipos (TypeScript 7) |
| `npm run lint` | ESLint + reglas de React Hooks (0 avisos permitidos) |
| `npm run format` / `format:check` | Prettier |
| `npm test` | Vitest: unitarios + componentes (jsdom) |
| `npm run test:e2e` | Playwright + auditoría de accesibilidad axe (usa el Chrome local, puerto 5300) |
| `npm run check` | typecheck + lint + formato + tests + build + verificación de la build |
| `npm run avatar:build` | Regenera el modelo provisional `public/models/sofia.glb` |

## Cómo probarlo

1. Abre la app y pulsa **Entrar en TERAPH**.
2. En la **sala de conversación**:
   - escribe un mensaje: el avatar pasa por *Pensando → Hablando → En espera* y reacciona con emociones discretas a lo que escribes;
   - pulsa **Detener respuesta** a mitad: el mensaje queda como «Respuesta interrumpida»;
   - el **micrófono** está marcado como SIMULADO: no graba, envía una pregunta de ejemplo;
   - escribe `/error` para ver el estado *Error*.
3. En **Configuración → Privacidad y datos** puedes desactivar el historial (borra lo guardado al instante, con confirmación), borrar tus conversaciones o **eliminar todos los datos**.

## Tecnologías

React 19 · TypeScript 7 (estricto) · Vite 8 · Tailwind CSS 4 · Motion · React Router 8 · Zustand 5 · Lucide · **Three.js 0.187 + React Three Fiber 9.8** · Vitest 5 + Testing Library · Playwright + axe-core · ESLint 10 + Prettier.

## Documentación

| Documento | Contenido |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Capas, flujos, privacidad, concurrencia, decisiones |
| [ROADMAP.md](ROADMAP.md) | Fases y estado |
| [CHANGELOG.md](CHANGELOG.md) | Cambios por versión |
| [JARVIS_AUDIT_RESPONSE.md](JARVIS_AUDIT_RESPONSE.md) | Respuesta punto por punto a la auditoría |
| [AVATAR_SPECIFICATION.md](AVATAR_SPECIFICATION.md) | Especificación del avatar 3D (Sofía) |
| [AVATAR_ASSET_REPORT.md](AVATAR_ASSET_REPORT.md) | Estado del modelo 3D provisional y qué falta para el definitivo |
| [ENGINE_ARCHITECTURE.md](ENGINE_ARCHITECTURE.md) | Arquitectura del motor 3D |
| [AVATAR_STUDIO_GUIDE.md](AVATAR_STUDIO_GUIDE.md) | Cómo usar el Avatar Studio |
| [MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md) | Cómo crear un personaje compatible (para artistas 3D) |
| [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) | Rendimiento medido, calculado y estimado |
| [SOFIA_V3_REVIEW.md](SOFIA_V3_REVIEW.md) | Integración de Sofía V3 y sus clips emocionales |
| [JARVIS_REVIEW_0.2.md](JARVIS_REVIEW_0.2.md) | Respuesta al prompt del motor gráfico 3D (fase 0.2) |
| [docs/BACKEND_CONTRACT.md](docs/BACKEND_CONTRACT.md) | Contrato del futuro backend de IA |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Visión y restricciones |
