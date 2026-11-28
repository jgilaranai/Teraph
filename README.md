# TERAPH

> «Tu equipo de asistentes, siempre contigo»

TERAPH es un ecosistema de asistentes virtuales especializados, representados por personajes animados con personalidad, voz, conocimientos y comportamiento propios. En lugar de un chatbot genérico, el usuario elige al especialista adecuado para cada necesidad.

**Estado actual: TERAPH Desktop 0.1.2** (estabilización tras la auditoría JARVIS). Prototipo navegable en **modo demostración**: las respuestas y el micrófono son **simulados**. No hay IA real ni servicios de pago (coste: 0 €).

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
| `npm run check` | typecheck + lint + formato + tests + build |

## Cómo probarlo

1. Abre la app y pulsa **Entrar en TERAPH**.
2. En la **sala de conversación**:
   - escribe un mensaje: el avatar pasa por *Pensando → Hablando → En espera* y reacciona con emociones discretas a lo que escribes;
   - pulsa **Detener respuesta** a mitad: el mensaje queda como «Respuesta interrumpida»;
   - el **micrófono** está marcado como SIMULADO: no graba, envía una pregunta de ejemplo;
   - escribe `/error` para ver el estado *Error*.
3. En **Configuración → Privacidad y datos** puedes desactivar el historial (borra lo guardado al instante, con confirmación), borrar tus conversaciones o **eliminar todos los datos**.

## Tecnologías

React 19 · TypeScript 7 (estricto) · Vite 8 · Tailwind CSS 4 · Motion · React Router 8 · Zustand 5 · Lucide · Vitest 5 + Testing Library · Playwright + axe-core · ESLint 10 + Prettier.

## Documentación

| Documento | Contenido |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Capas, flujos, privacidad, concurrencia, decisiones |
| [ROADMAP.md](ROADMAP.md) | Fases y estado |
| [CHANGELOG.md](CHANGELOG.md) | Cambios por versión |
| [JARVIS_AUDIT_RESPONSE.md](JARVIS_AUDIT_RESPONSE.md) | Respuesta punto por punto a la auditoría |
| [AVATAR_SPECIFICATION.md](AVATAR_SPECIFICATION.md) | Especificación del avatar 3D (Sofía) |
| [docs/BACKEND_CONTRACT.md](docs/BACKEND_CONTRACT.md) | Contrato del futuro backend de IA |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Visión y restricciones |
