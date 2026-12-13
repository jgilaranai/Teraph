import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import { MessagesSquare, RotateCcw, Search, Trash2 } from 'lucide-react'
import { ASSISTANTS, ASSISTANT_MAP } from '@/config/assistants'
import { conversationAssistant } from '@/features/characters/roomCharacter'
import { useCharacterStore } from '@/stores/characterStore'
import { ROUTES } from '@/core/constants'
import type { AssistantId } from '@/core/types'
import { normalize } from '@/services/ai/mockResponses'
import { relativeTime } from '@/hooks/format'
import { useConversationStore } from '@/stores/conversationStore'
import { confirmAction } from '@/stores/confirmStore'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { accentVars, Button, cx, EmptyState, IconButton, PageHeader, Tag } from '@/components/ui'

export default function HistoryPage() {
  const characters = useCharacterStore((s) => s.characters)
  const navigate = useNavigate()
  const conversations = useConversationStore((s) => s.conversations)
  const remove = useConversationStore((s) => s.remove)
  const restoreDemo = useConversationStore((s) => s.restoreDemo)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<AssistantId | 'all'>('all')

  const results = useMemo(() => {
    const q = normalize(query.trim())
    return [...conversations]
      .filter((c) => filter === 'all' || c.assistantId === filter)
      .filter((c) => !q || normalize(c.title).includes(q) || c.messages.some((m) => normalize(m.content).includes(q)))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }, [conversations, filter, query])

  const counts = useMemo(() => {
    const map: Partial<Record<AssistantId, number>> = {}
    conversations.forEach((c) => (map[c.assistantId] = (map[c.assistantId] ?? 0) + 1))
    return map
  }, [conversations])

  return (
    <div className="mx-auto w-full max-w-[1180px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Conversaciones"
        title="Historial"
        description="Retoma cualquier conversación anterior. «demo» = datos ficticios · «temporal» = no se guarda y desaparece al recargar."
        actions={
          <Button variant="ghost" size="sm" icon={<RotateCcw className="size-3.5" />} onClick={restoreDemo}>
            Restaurar demo
          </Button>
        }
      />

      {/* Búsqueda y filtros */}
      <div className="mb-6 flex flex-col gap-3">
        <label className="flex h-11 items-center gap-2.5 rounded-xl bg-bg-2 px-3.5 hairline focus-within:border-line-strong">
          <Search className="size-4 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en títulos y mensajes…"
            aria-label="Buscar conversaciones"
            className="flex-1 bg-transparent text-sm placeholder:text-faint focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar por especialista">
          <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label={`Todos · ${conversations.length}`} />
          {ASSISTANTS.map((a) => (
            <FilterChip
              key={a.id}
              active={filter === a.id}
              onClick={() => setFilter(a.id)}
              label={`${a.name} · ${counts[a.id] ?? 0}`}
              color={a.color}
            />
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="size-5" />}
          title="No hay conversaciones"
          text={query || filter !== 'all' ? 'Prueba con otra búsqueda o filtro.' : 'Empieza a hablar con cualquier especialista.'}
          action={
            <Button variant="primary" onClick={() => navigate(ROUTES.specialists)}>
              Ver especialistas
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {results.map((c) => {
              const a = conversationAssistant(ASSISTANT_MAP[c.assistantId], c, characters)
              const preview = [...c.messages].reverse().find((m) => m.role === 'assistant')?.content ?? ''
              return (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="group overflow-hidden rounded-2xl bg-bg-2 hairline transition-colors hover:bg-surface/60"
                >
                  <div className="flex items-center gap-4 p-4">
                    <button
                      onClick={() => navigate(ROUTES.room(c.assistantId, c.id))}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
                    >
                      <span
                        className="size-11 shrink-0 overflow-hidden rounded-full"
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
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[15px] font-medium">{c.title}</span>
                          {c.origin === 'demo' && <Tag>demo</Tag>}
                          {c.persistence === 'temporary' && <Tag color="#F2C46D">temporal · no se guarda</Tag>}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-muted">{preview}</span>
                        <span className="mt-1 block text-xs text-faint">
                          <span className="accent-text" style={accentVars(a)}>
                            {a.name}
                          </span>{' '}
                          · {c.messages.length} mensajes · {relativeTime(c.updatedAt)}
                        </span>
                      </span>
                    </button>
                    <IconButton
                      label={`Eliminar conversación: ${c.title}`}
                      size="sm"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'Eliminar conversación',
                          description: `«${c.title}» se eliminará de este dispositivo. Esta acción no se puede deshacer.`,
                          confirmLabel: 'Eliminar',
                          tone: 'danger',
                        })
                        if (ok) remove(c.id)
                      }}
                      className="opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}

function FilterChip({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color?: string }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors',
        active ? 'bg-surface text-ink hairline' : 'text-muted hover:text-ink',
      )}
    >
      {color && <span className="mr-1.5 inline-block size-1.5 rounded-full align-middle" style={{ backgroundColor: color }} />}
      {label}
    </button>
  )
}
