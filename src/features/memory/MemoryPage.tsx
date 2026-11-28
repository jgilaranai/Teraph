import { useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Brain, Lock, RotateCcw, Share2, Trash2 } from 'lucide-react'
import { ASSISTANTS, ASSISTANT_MAP } from '@/config/assistants'
import type { MemoryItem, MemoryScope } from '@/core/types'
import { useMemoryStore } from '@/stores/memoryStore'
import { confirmAction } from '@/stores/confirmStore'
import { Button, Card, cx, EmptyState, IconButton, PageHeader, Switch, Tag } from '@/components/ui'

const CATEGORY_LABEL: Record<MemoryItem['category'], string> = {
  preference: 'Preferencia',
  authorized: 'Autorizada',
  context: 'Contexto',
}

export default function MemoryPage() {
  const m = useMemoryStore()
  const [scope, setScope] = useState<MemoryScope>('shared')
  const items = m.items.filter((i) => i.scope === scope)
  const scopeName = scope === 'shared' ? 'Memoria compartida' : `Memoria de ${ASSISTANT_MAP[scope].name}`

  return (
    <div className="mx-auto w-full max-w-[1180px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Memoria"
        title="Lo que tu equipo recuerda"
        description="Tú decides qué recuerdan los asistentes. En esta versión la memoria es solo de demostración y nunca guarda datos personales sensibles."
        actions={
          <Button variant="ghost" size="sm" icon={<RotateCcw className="size-3.5" />} onClick={m.restoreDemo}>
            Restaurar demo
          </Button>
        }
      />

      <div className="mb-6 flex items-start gap-3 rounded-card border border-primary/20 bg-primary/[0.05] p-4">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary-soft" />
        <p className="text-sm text-muted">
          <span className="font-medium text-ink">Vista previa de la función.</span> En futuras fases la memoria se guardará
          cifrada y solo con tu autorización explícita. Podrás revisar, exportar o eliminar cualquier recuerdo.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Controles */}
        <div className="flex flex-col gap-4">
          <Card className="p-4">
            <Row label="Memoria activada" hint="Permitir que los asistentes recuerden información">
              <Switch label="Memoria activada" checked={m.enabled} onChange={m.setEnabled} />
            </Row>
            <div className="my-3 h-px bg-line" />
            <Row label="Memoria compartida" hint="Información común a todo el equipo">
              <Switch label="Memoria compartida" checked={m.sharedEnabled} onChange={m.setSharedEnabled} />
            </Row>
          </Card>

          <Card className="p-2">
            <ScopeButton
              active={scope === 'shared'}
              onClick={() => setScope('shared')}
              icon={<Share2 className="size-4" />}
              label="Compartida"
              count={m.items.filter((i) => i.scope === 'shared').length}
            />
            <p className="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-[0.12em] text-faint uppercase">Por especialista</p>
            {ASSISTANTS.map((a) => (
              <div key={a.id} className="flex items-center gap-1">
                <ScopeButton
                  active={scope === a.id}
                  onClick={() => setScope(a.id)}
                  icon={<span className="size-2 rounded-full" style={{ backgroundColor: a.color }} />}
                  label={a.name}
                  count={m.items.filter((i) => i.scope === a.id).length}
                  muted={!m.perAssistant[a.id]}
                />
                <div className="pr-2">
                  <Switch
                    label={`Memoria de ${a.name}`}
                    checked={m.perAssistant[a.id]}
                    onChange={() => m.toggleAssistant(a.id)}
                    accent={a.color}
                  />
                </div>
              </div>
            ))}
          </Card>
        </div>

        {/* Elementos */}
        <div className={cx(!m.enabled && 'pointer-events-none opacity-50')}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">{scopeName}</h2>
            {items.length > 0 && (
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 className="size-3.5" />}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: `Borrar ${scopeName.toLowerCase()}`,
                    description: 'Se eliminarán todos los recuerdos de este ámbito. Esta acción no se puede deshacer.',
                    confirmLabel: 'Borrar',
                    tone: 'danger',
                  })
                  if (ok) m.clearScope(scope)
                }}
              >
                Borrar todo
              </Button>
            )}
          </div>
          {items.length === 0 ? (
            <EmptyState
              icon={<Brain className="size-5" />}
              title="Nada guardado aquí"
              text="Cuando autorices a un asistente a recordar algo, aparecerá en esta lista."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {items.map((i) => (
                  <motion.li
                    key={i.id}
                    layout
                    exit={{ opacity: 0, x: 12 }}
                    className="group flex items-center gap-4 rounded-2xl bg-bg-2 p-4 hairline"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{i.label}</p>
                        <Tag>{CATEGORY_LABEL[i.category]}</Tag>
                        <Tag>demo</Tag>
                      </div>
                      <p className="mt-1 text-sm text-muted">{i.value}</p>
                    </div>
                    <IconButton
                      label="Eliminar recuerdo"
                      size="sm"
                      onClick={() => m.remove(i.id)}
                      className="opacity-60 group-hover:opacity-100"
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          <div className="mt-6 flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                const ok = await confirmAction({
                  title: 'Eliminar toda la memoria',
                  description:
                    'Se borrarán todos los recuerdos, compartidos y por especialista. Esta acción no se puede deshacer.',
                  confirmLabel: 'Eliminar todo',
                  tone: 'danger',
                })
                if (ok) m.clearAll()
              }}
            >
              Eliminar toda la memoria
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      {children}
    </div>
  )
}

function ScopeButton({
  active,
  onClick,
  icon,
  label,
  count,
  muted,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  label: string
  count: number
  muted?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'flex flex-1 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors',
        active ? 'bg-white/[0.06] text-ink' : 'text-muted hover:bg-white/[0.03] hover:text-ink',
        muted && 'opacity-50',
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      <span className="text-xs text-faint">{count}</span>
    </button>
  )
}
