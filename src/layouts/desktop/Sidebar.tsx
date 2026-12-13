import { NavLink, useLocation } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import { FlaskConical, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NAV_ITEMS } from '@/config/navigation'
import { ASSISTANTS } from '@/config/assistants'
import { ROUTES } from '@/core/constants'
import { Logo } from '@/components/Logo'
import { cx, IconButton } from '@/components/ui'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { useUIStore } from '@/stores/uiStore'
import { useSettingsStore } from '@/stores/settingsStore'

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export function Sidebar() {
  const collapsed = useUIStore((s) => s.sidebarCollapsed)
  const toggle = useUIStore((s) => s.toggleSidebar)
  const name = useSettingsStore((s) => s.displayName)
  const { pathname, search } = useLocation()
  // Hablando con un personaje propio, no se resalta al especialista base (no es él quien habla).
  const withCharacter = new URLSearchParams(search).has('personaje')

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 264 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="relative z-30 flex h-full shrink-0 flex-col border-r border-line bg-bg-2/60"
      aria-label="Menú lateral"
    >
      {/* Cabecera */}
      <div className={cx('flex h-16 items-center px-5', collapsed ? 'justify-center px-0' : 'justify-between')}>
        <NavLink to={ROUTES.home} aria-label="TERAPH, inicio">
          <Logo collapsed={collapsed} />
        </NavLink>
        {!collapsed && (
          <IconButton label="Contraer menú" size="sm" onClick={toggle}>
            <PanelLeftClose className="size-4" />
          </IconButton>
        )}
      </div>

      {/* Navegación */}
      <nav className="mt-2 flex flex-col gap-0.5 px-3" aria-label="Navegación principal">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cx(
                'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors',
                collapsed && 'justify-center px-0',
                isActive ? 'text-ink' : 'text-muted hover:bg-white/[0.035] hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-xl bg-white/[0.06] hairline"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  />
                )}
                <Icon className={cx('relative size-[18px] shrink-0', isActive && 'text-primary-soft')} />
                <AnimatePresence>
                  {!collapsed && (
                    <motion.span {...fade} className="relative truncate">
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </>
            )}
          </NavLink>
        ))}
        {import.meta.env.DEV && (
          <NavLink
            to="/dev/avatar-studio"
            title={collapsed ? 'Avatar Studio (desarrollo)' : undefined}
            className={({ isActive }) =>
              cx(
                'flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] font-medium',
                collapsed && 'justify-center px-0',
                isActive ? 'bg-warning/10 text-warning' : 'text-warning hover:bg-warning/5',
              )
            }
          >
            <FlaskConical className="relative size-[18px] shrink-0" aria-hidden />
            {!collapsed && <span>Avatar Studio · dev</span>}
          </NavLink>
        )}
      </nav>

      {/* Asistentes */}
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3">
        {!collapsed && <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">Asistentes</p>}
        <ul className="flex flex-col gap-0.5">
          {ASSISTANTS.map((a) => {
            const active = !withCharacter && pathname.startsWith(`/sala/${a.id}`)
            return (
              <li key={a.id}>
                <NavLink
                  to={ROUTES.room(a.id)}
                  title={collapsed ? `${a.name} · ${a.specialty}` : undefined}
                  className={cx(
                    'flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors',
                    collapsed && 'justify-center px-0',
                    active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.035]',
                  )}
                >
                  <span
                    className="relative size-9 shrink-0 overflow-hidden rounded-full"
                    style={{
                      background: `color-mix(in oklab, ${a.color} 22%, var(--color-surface))`,
                      boxShadow: active ? `0 0 0 2px ${a.color}` : undefined,
                    }}
                  >
                    <AvatarEngine assistant={a} framing="portrait" showStateFx={false} quality="low" className="h-full w-full" />
                  </span>
                  {!collapsed && (
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium">{a.name}</span>
                      <span className="block truncate text-xs text-faint">{a.specialty}</span>
                    </span>
                  )}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </div>

      {/* Perfil */}
      <div className="border-t border-line p-3">
        <NavLink
          to={ROUTES.settings}
          className={cx(
            'flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.035]',
            collapsed && 'justify-center',
          )}
          title="Perfil y configuración"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-soft to-primary text-sm font-semibold text-white">
            {(name.trim()[0] ?? 'T').toUpperCase()}
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-medium">{name.trim() || 'Invitado'}</span>
              <span className="block truncate text-xs text-faint">Modo demostración</span>
            </span>
          )}
        </NavLink>
        {collapsed && (
          <div className="mt-2 flex justify-center">
            <IconButton label="Expandir menú" size="sm" onClick={toggle}>
              <PanelLeftOpen className="size-4" />
            </IconButton>
          </div>
        )}
      </div>
    </motion.aside>
  )
}
