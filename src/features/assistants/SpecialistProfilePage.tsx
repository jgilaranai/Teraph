import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowLeft, Check, MessageCircle, ShieldAlert, TriangleAlert } from 'lucide-react'
import { getAssistant } from '@/config/assistants'
import { ROUTES } from '@/core/constants'
import { accentVars, AIBadge, Button, Tag } from '@/components/ui'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { EnvironmentScene } from '@/features/avatars/EnvironmentScene'
import { useSettingsStore } from '@/stores/settingsStore'

const ease = [0.22, 1, 0.36, 1] as const

export default function SpecialistProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const quality = useSettingsStore((s) => s.animationQuality)
  const a = getAssistant(id)
  if (!a) return <Navigate to={ROUTES.specialists} replace />

  return (
    <div className="mx-auto w-full max-w-[1480px] px-6 py-8 lg:px-10 lg:py-10">
      <Link to={ROUTES.specialists} className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Especialistas
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Avatar destacado */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease }}
          className="relative aspect-[4/5] max-h-[78vh] overflow-hidden rounded-panel hairline lg:sticky lg:top-8"
        >
          <EnvironmentScene assistant={a} />
          <AvatarEngine
            assistant={a}
            state="idle"
            quality={quality}
            className="absolute inset-x-0 bottom-0 mx-auto h-[92%] w-full"
          />
          <div className="absolute top-4 left-4 flex gap-2">
            <AIBadge className="bg-black/30 text-white/80 backdrop-blur" />
          </div>
          <div className="absolute right-4 bottom-4 left-4 rounded-2xl glass p-4 hairline">
            <p className="text-xs text-muted">Entorno</p>
            <p className="text-sm font-medium">{a.environment.name}</p>
          </div>
        </motion.div>

        {/* Información */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease, delay: 0.08 }}
        >
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ backgroundColor: a.color }} />
            <p className="accent-text text-sm font-medium" style={accentVars(a)}>
              {a.specialty}
            </p>
          </div>
          <h1 className="mt-2 text-[40px] leading-none font-semibold tracking-tight">{a.name}</h1>
          <p className="mt-3 text-lg text-muted">{a.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {a.personality.map((p) => (
              <Tag key={p} color={a.color} soft={a.colorSoft}>
                {p}
              </Tag>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-ink/85">{a.description}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              variant="primary"
              size="lg"
              accent={a.color}
              icon={<MessageCircle className="size-4" />}
              onClick={() => navigate(ROUTES.room(a.id))}
            >
              Iniciar conversación
            </Button>
          </div>

          <div className="mt-10 grid gap-4 xl:grid-cols-2">
            <section className="rounded-card bg-bg-2 p-5 hairline">
              <h2 className="mb-3 text-sm font-semibold">Capacidades</h2>
              <ul className="space-y-2.5">
                {a.capabilities.map((c) => (
                  <li key={c} className="flex gap-2.5 text-sm text-ink/85">
                    <Check className="mt-0.5 size-4 shrink-0" style={{ color: a.color }} />
                    {c}
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-card bg-bg-2 p-5 hairline">
              <h2 className="mb-3 text-sm font-semibold">Limitaciones</h2>
              <ul className="space-y-2.5">
                {a.protocol.limitations.map((c) => (
                  <li key={c} className="flex gap-2.5 text-sm text-muted">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning/80" />
                    {c}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="mt-4 rounded-card bg-bg-2 p-5 hairline">
            <h2 className="mb-3 text-sm font-semibold">Ejemplos de preguntas</h2>
            <div className="flex flex-wrap gap-2">
              {a.suggestedQuestions.map((q) => (
                <button
                  key={q}
                  onClick={() => navigate(`${ROUTES.room(a.id)}?q=${encodeURIComponent(q)}`)}
                  className="cursor-pointer rounded-xl bg-surface px-3.5 py-2 text-left text-[13px] transition-colors hover:bg-surface-2"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>

          <section className="mt-4 flex gap-3 rounded-card border border-warning/15 bg-warning/[0.04] p-5">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="text-sm">
              <p className="font-medium">Protocolo</p>
              <p className="mt-1 text-muted">{a.protocol.disclaimer}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-muted">
                {a.protocol.escalation.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          </section>
        </motion.div>
      </div>
    </div>
  )
}
