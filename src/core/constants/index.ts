export const APP_NAME = 'TERAPH'
export const APP_VERSION = '0.2.4'
export const APP_TAGLINE = 'Tu equipo de asistentes, siempre contigo'
export const STORAGE_PREFIX = 'teraph:'

export const SIMULATION_LABEL = 'Simulación'

export const AI_DISCLAIMER =
  'Los asistentes de TERAPH son inteligencias artificiales. No sustituyen a profesionales cualificados.'

export const EMERGENCY_NUMBER = '112'

/** Puntos de corte compartidos por los layouts desktop y responsive. */
export const BREAKPOINTS = { mobile: 760, compact: 1100, wide: 1680 } as const

export const ROUTES = {
  welcome: '/',
  home: '/inicio',
  specialists: '/especialistas',
  specialist: (id: string) => `/especialistas/${id}`,
  /** Sala de un especialista; opcionalmente una conversación concreta o un personaje propio. */
  room: (id: string, conversationId?: string, characterId?: string) => {
    const q = new URLSearchParams()
    if (conversationId) q.set('c', conversationId)
    if (characterId) q.set('personaje', characterId)
    const s = q.toString()
    return s ? `/sala/${id}?${s}` : `/sala/${id}`
  },
  history: '/conversaciones',
  memory: '/memoria',
  settings: '/configuracion',
  characters: '/personajes',
} as const
