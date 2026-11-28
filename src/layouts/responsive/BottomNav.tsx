import { NavLink } from 'react-router'
import { NAV_ITEMS } from '@/config/navigation'
import { cx } from '@/components/ui'

/**
 * Navegación inferior para pantallas estrechas (base de la futura versión móvil).
 * Reutiliza exactamente los mismos elementos de navegación que el menú lateral.
 */
export function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal"
      className="glass fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-line px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cx(
              'flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium',
              isActive ? 'text-ink' : 'text-faint',
            )
          }
        >
          <Icon className="size-5" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
