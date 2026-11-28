# TERAPH

> «Tu equipo de asistentes, siempre contigo»

TERAPH es un ecosistema de asistentes virtuales especializados, representados por personajes animados con personalidad, voz, conocimientos y comportamiento propios. En lugar de un chatbot genérico, el usuario elige al especialista adecuado para cada necesidad.

**Estado actual: TERAPH Desktop 0.1.** Es un prototipo visual navegable con conversaciones **simuladas**. No usa IA real ni servicios de pago (coste: 0 €).

## Especialistas

| Asistente | Especialidad | Color |
|---|---|---|
| Sofía | Apoyo emocional | Lavanda |
| Adrián | Orientación jurídica | Azul |
| Héctor | Seguridad ciudadana (no es policía) | Azul oscuro |
| Elena | Información sanitaria | Turquesa |
| Daniel | Educación financiera | Verde |
| Nora | Asistente personal | Violeta |

Todos se identifican como inteligencias artificiales. Ninguna respuesta constituye asesoramiento profesional.

## Requisitos

- Node.js 20 o superior (probado con Node 26)
- npm 10 o superior

## Instalación y ejecución

```bash
npm install
npm run dev        # servidor de desarrollo → http://localhost:5200
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Comprobación de TypeScript + build de producción en `dist/` |
| `npm run typecheck` | Solo comprobación de tipos |
| `npm test` | Tests unitarios (Vitest) |
| `npm run preview` | Sirve el build de producción |

## Cómo probarlo

1. Abre la app y pulsa **Entrar en TERAPH**.
2. En **Inicio**, elige un especialista o una pregunta recomendada.
3. En la **sala de conversación**:
   - escribe un mensaje y verás al avatar pasar por *Pensando → Hablando → En espera*;
   - pulsa el **micrófono** para ver el estado *Escuchando*. En esta fase el micrófono es simulado: no se graba audio y se envía una pregunta de ejemplo;
   - escribe `/error` para ver el estado *Error*.
4. Revisa **Conversaciones** (buscar, filtrar, abrir y eliminar), **Memoria** y **Configuración**.

## Tecnologías

React 19 · TypeScript (estricto) · Vite · Tailwind CSS v4 · Motion · React Router · Zustand · Lucide · Vitest.

Más detalles en [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md) y [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).
