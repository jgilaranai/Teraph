import type { AssistantId, Conversation, MemoryItem, Message } from '@/core/types'

/** Datos ficticios de demostración. No contienen información personal real. */

const HOUR = 3_600_000
const DAY = 24 * HOUR

type Seed = { assistantId: AssistantId; ago: number; title: string; turns: [string, string][] }

const SEEDS: Seed[] = [
  {
    assistantId: 'nora',
    ago: 2 * HOUR,
    title: 'Planificar la semana de lanzamiento',
    turns: [
      [
        'Ayúdame a planificar mi semana, tengo un lanzamiento el jueves',
        'Perfecto. Reservemos lunes y martes para cerrar lo crítico, el miércoles para pruebas y el jueves por la mañana sin reuniones. ¿Qué tareas son imprescindibles?',
      ],
      [
        'Revisar textos, preparar la demo y enviar el email',
        'Hecho: textos el lunes, demo el martes y email programado el miércoles por la tarde. Te dejo el viernes libre para revisar resultados.',
      ],
    ],
  },
  {
    assistantId: 'daniel',
    ago: 1 * DAY + 3 * HOUR,
    title: 'Presupuesto mensual con la regla 50/30/20',
    turns: [
      [
        '¿Qué es la regla 50/30/20?',
        'Reparte tus ingresos netos: 50 % necesidades, 30 % deseos y 20 % ahorro o deudas. Es una guía orientativa que puedes ajustar.',
      ],
    ],
  },
  {
    assistantId: 'sofia',
    ago: 2 * DAY + 5 * HOUR,
    title: 'Me cuesta desconectar del trabajo',
    turns: [
      [
        'Me cuesta desconectar del trabajo',
        'Desconectar cuesta cuando el trabajo no tiene un final claro. Un pequeño ritual de salida ayuda: cerrar sesión, apuntar la primera tarea de mañana y caminar diez minutos.',
      ],
    ],
  },
  {
    assistantId: 'hector',
    ago: 4 * DAY,
    title: 'SMS sospechoso del banco',
    turns: [
      [
        'Me ha llegado un SMS del banco pidiéndome entrar en un enlace',
        'No pulses el enlace. Ninguna entidad seria te pedirá claves por SMS. Si ya introdujiste datos, llama a tu banco por su número oficial.',
      ],
    ],
  },
  {
    assistantId: 'adrian',
    ago: 6 * DAY,
    title: 'Devolución de la fianza del alquiler',
    turns: [
      [
        '¿Qué derechos tengo si mi casero no me devuelve la fianza?',
        'Con carácter general, el arrendador debe devolverla salvo daños o deudas justificadas. Reúne contrato, fotos y justificantes y reclama por escrito.',
      ],
    ],
  },
  {
    assistantId: 'elena',
    ago: 9 * DAY,
    title: 'Preparar la revisión médica anual',
    turns: [
      [
        'Ayúdame a preparar mi próxima cita médica',
        'Apunta tus síntomas con fechas, lleva la lista de medicamentos y prepara dos o tres preguntas prioritarias.',
      ],
    ],
  },
]

export function createDemoConversations(now = Date.now()): Conversation[] {
  return SEEDS.map((seed, i) => {
    const start = now - seed.ago
    const messages: Message[] = []
    seed.turns.forEach(([q, a], t) => {
      messages.push({ id: `demo_${i}_${t}_u`, role: 'user', content: q, createdAt: start + t * 120_000, status: 'done' })
      messages.push({
        id: `demo_${i}_${t}_a`,
        role: 'assistant',
        content: a,
        createdAt: start + t * 120_000 + 4_000,
        simulated: true,
        status: 'done',
      })
    })
    return {
      id: `demo_${seed.assistantId}_${i}`,
      assistantId: seed.assistantId,
      title: seed.title,
      messages,
      createdAt: start,
      updatedAt: start + seed.turns.length * 120_000,
      origin: 'demo',
      persistence: 'persistent',
    }
  })
}

export function createDemoMemory(now = Date.now()): MemoryItem[] {
  const items: Omit<MemoryItem, 'createdAt' | 'demo'>[] = [
    { id: 'mem_1', scope: 'shared', category: 'preference', label: 'Tono preferido', value: 'Cercano y directo' },
    { id: 'mem_2', scope: 'shared', category: 'preference', label: 'Idioma', value: 'Español' },
    {
      id: 'mem_3',
      scope: 'shared',
      category: 'authorized',
      label: 'Franja horaria',
      value: 'Prefiere recibir recordatorios por la mañana',
    },
    {
      id: 'mem_4',
      scope: 'nora',
      category: 'context',
      label: 'Método de trabajo',
      value: 'Bloques de 50 minutos con pausas de 10',
    },
    {
      id: 'mem_5',
      scope: 'daniel',
      category: 'context',
      label: 'Objetivo de ahorro',
      value: 'Fondo de emergencia (ejemplo ficticio)',
    },
    { id: 'mem_6', scope: 'sofia', category: 'preference', label: 'Ejercicio favorito', value: 'Respiración 4-7-8' },
  ]
  return items.map((it, i) => ({ ...it, createdAt: now - i * 3 * 3_600_000, demo: true }))
}
