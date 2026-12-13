import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, CalendarCheck, History, Sparkles, Wind } from 'lucide-react'
import { ASSISTANTS, ASSISTANT_MAP } from '@/config/assistants'
import { conversationAssistant } from '@/features/characters/roomCharacter'
import { useCharacterStore } from '@/stores/characterStore'
import { ROUTES } from '@/core/constants'
import type { AssistantId } from '@/core/types'
import { greeting, relativeTime } from '@/hooks/format'
import { useConversationStore } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { AssistantCard } from '@/features/assistants/AssistantCard'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { accentVars, cx } from '@/components/ui'

export default function HomePage() {
  const characters = useCharacterStore((s) => s.characters)
  const navigate = useNavigate()
  const name = useSettingsStore((s) => s.displayName).trim()
  const conversations = useConversationStore((s) => s.conversations)
  const [filter, setFilter] = useState<AssistantId | 'all'>('all')

  const recent = useMemo(() => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4), [conversations])
  const last = recent[0]
  const recommended = useMemo(() => ASSISTANTS.map((a) => ({ a, q: a.suggestedQuestions[0] ?? '' })), [])
  const shown = filter === 'all' ? ASSISTANTS : ASSISTANTS.filter((a) => a.id === filter)

  const quickActions = [
    {
      icon: Sparkles,
      label: 'Nueva conversación',
      hint: 'Con Nora, tu asistente personal',
      color: ASSISTANT_MAP.nora.color,
      onClick: () => navigate(ROUTES.room('nora')),
    },
    {
      icon: History,
      label: 'Continuar',
      hint: last
        ? `${conversationAssistant(ASSISTANT_MAP[last.assistantId], last, characters).name} · ${relativeTime(last.updatedAt)}`
        : 'Sin conversaciones',
      color: '#8875FF',
      onClick: () => last && navigate(ROUTES.room(last.assistantId, last.id)),
    },
    {
      icon: Wind,
      label: 'Respirar un momento',
      hint: 'Ejercicio guiado con Sofía',
      color: ASSISTANT_MAP.sofia.color,
      onClick: () => navigate(`${ROUTES.room('sofia')}?q=${encodeURIComponent('Enséñame un ejercicio de respiración')}`),
    },
    {
      icon: CalendarCheck,
      label: 'Planificar mi semana',
      hint: 'Prioridades con Nora',
      color: ASSISTANT_MAP.nora.colorSoft,
      onClick: () => navigate(`${ROUTES.room('nora')}?q=${encodeURIComponent('Ayúdame a planificar mi semana')}`),
    },
  ]

  return (
    <div className="mx-auto w-full max-w-[1480px] px-6 py-8 lg:px-10 lg:py-10">
      {/* Saludo */}
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-8"
      >
        <p className="text-sm text-muted">
          {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 className="mt-1 text-[30px] font-semibold tracking-tight lg:text-[36px]">
          {greeting()}
          {name ? `, ${name}` : ''}.
        </h1>
        <p className="mt-1 text-[15px] text-muted">¿Con quién de tu equipo quieres hablar hoy?</p>
      </motion.header>

      {/* Acciones rápidas */}
      <section aria-label="Acciones rápidas" className="mb-10 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {quickActions.map(({ icon: Icon, label, hint, color, onClick }, i) => (
          <motion.button
            key={label}
            onClick={onClick}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i }}
            whileHover={{ y: -2 }}
            className="group flex cursor-pointer items-center gap-3.5 rounded-2xl bg-bg-2 p-4 text-left hairline transition-colors hover:bg-surface"
          >
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl"
              style={{ color, backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)` }}
            >
              <Icon className="size-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{label}</span>
              <span className="block truncate text-xs text-muted">{hint}</span>
            </span>
          </motion.button>
        ))}
      </section>

      {/* Selector de especialistas */}
      <section aria-labelledby="h-team" className="mb-12">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="h-team" className="text-lg font-semibold tracking-tight">
            Tu equipo
          </h2>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar especialistas">
            {[{ id: 'all' as const, name: 'Todos', color: '#8875FF' }, ...ASSISTANTS].map((a) => (
              <button
                key={a.id}
                role="tab"
                aria-selected={filter === a.id}
                onClick={() => setFilter(a.id)}
                className={cx(
                  'cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors',
                  filter === a.id ? 'bg-surface text-ink hairline' : 'text-muted hover:text-ink',
                )}
              >
                {a.id !== 'all' && (
                  <span className="mr-1.5 inline-block size-1.5 rounded-full align-middle" style={{ backgroundColor: a.color }} />
                )}
                {a.name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
          {shown.map((a, i) => (
            <AssistantCard key={a.id} assistant={a} index={i} />
          ))}
        </div>
      </section>

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        {/* Conversaciones recientes */}
        <section aria-labelledby="h-recent" className="min-w-0">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="h-recent" className="text-lg font-semibold tracking-tight">
              Conversaciones recientes
            </h2>
            <Link to={ROUTES.history} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
              Ver todas <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <ul className="overflow-hidden rounded-card bg-bg-2 hairline">
            {recent.length === 0 && <li className="p-6 text-sm text-muted">Todavía no hay conversaciones.</li>}
            {recent.map((c) => {
              const a = conversationAssistant(ASSISTANT_MAP[c.assistantId], c, characters)
              const lastMsg = c.messages[c.messages.length - 1]
              return (
                <li key={c.id} className="border-b border-line last:border-0">
                  <Link
                    to={ROUTES.room(c.assistantId, c.id)}
                    className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.025]"
                  >
                    <span
                      className="size-10 shrink-0 overflow-hidden rounded-full"
                      style={{ background: `color-mix(in oklab, ${a.color} 22%, var(--color-surface))` }}
                    >
                      <AvatarEngine
                        assistant={a}
                        framing="portrait"
                        showStateFx={false}
                        quality="low"
                        className="h-full w-full"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-medium">{c.title}</span>
                        <span className="shrink-0 text-xs text-faint">{relativeTime(c.updatedAt)}</span>
                      </span>
                      <span className="block truncate text-[13px] text-muted">
                        <span className="accent-text" style={accentVars(a)}>
                          {a.name}
                        </span>{' '}
                        · {lastMsg?.content}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        {/* Preguntas recomendadas */}
        <section aria-labelledby="h-reco" className="min-w-0">
          <h2 id="h-reco" className="mb-4 text-lg font-semibold tracking-tight">
            Preguntas recomendadas
          </h2>
          <ul className="grid gap-2">
            {recommended.map(({ a, q }) => (
              <li key={a.id}>
                <button
                  onClick={() => navigate(`${ROUTES.room(a.id)}?q=${encodeURIComponent(q)}`)}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-xl bg-bg-2 px-4 py-3 text-left hairline transition-colors hover:bg-surface"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: a.color }} />
                  <span className="min-w-0 flex-1 truncate text-sm">{q}</span>
                  <span className="shrink-0 text-xs text-faint">{a.name}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
