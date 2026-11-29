import { Brain, House, MessagesSquare, Palette, Settings, Users, type LucideIcon } from 'lucide-react'
import { ROUTES } from '@/core/constants'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** Navegación principal: la usan el menú lateral (desktop) y la barra inferior (móvil). */
export const NAV_ITEMS: NavItem[] = [
  { to: ROUTES.home, label: 'Inicio', icon: House },
  { to: ROUTES.specialists, label: 'Especialistas', icon: Users },
  { to: ROUTES.characters, label: 'Personajes', icon: Palette },
  { to: ROUTES.history, label: 'Conversaciones', icon: MessagesSquare },
  { to: ROUTES.memory, label: 'Memoria', icon: Brain },
  { to: ROUTES.settings, label: 'Configuración', icon: Settings },
]
