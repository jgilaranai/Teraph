import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { Check, Copy, MessageCircle, Pencil, Plus, Shuffle, Sparkles, Trash2, UserRound } from 'lucide-react'
import { ROUTES } from '@/core/constants'
import type { AssistantId, AvatarEmotion, AvatarState, CharacterDraft, CustomCharacter } from '@/core/types'
import { ASSISTANT_MAP } from '@/config/assistants'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { EnvironmentScene } from '@/features/avatars/EnvironmentScene'
import { STATE_LABELS } from '@/features/avatars/types'
import { useCharacterStore } from '@/stores/characterStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { confirmAction } from '@/stores/confirmStore'
import { AIBadge, Button, Card, cx, EmptyState, PageHeader, Slider, Tag } from '@/components/ui'
import {
  ACCENT_COLORS,
  ACCESSORIES,
  BASE_ROLE_IDS,
  BROWS,
  characterToAssistant,
  defaultDraft,
  defaultTraits,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  MAX_CHARACTERS,
  MAX_NAME_LENGTH,
  MAX_TRAITS,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  PERSONALITY_TRAITS,
  randomizeAppearance,
  SKIN_TONES,
  validateName,
  type Swatch,
} from './characterOptions'

/**
 * Estudio de personajes: crea tu propio personaje sobre uno de los seis roles.
 * Vista previa en vivo con el AvatarEngine (SVG paramétrico). Todo se guarda solo en este
 * dispositivo. El rol base fija conocimientos, límites, protocolo y privacidad.
 */

const PREVIEW_STATES: AvatarState[] = ['idle', 'listening', 'thinking', 'speaking', 'error']
const PREVIEW_EMOTIONS: { value: AvatarEmotion; label: string }[] = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'warmth', label: 'Calidez' },
  { value: 'empathy', label: 'Empatía' },
  { value: 'curiosity', label: 'Curiosidad' },
  { value: 'concern', label: 'Preocupación' },
  { value: 'serious', label: 'Seriedad' },
]

type Appearance = CharacterDraft['appearance']

export default function CharacterStudioPage() {
  const characters = useCharacterStore((s) => s.characters)
  const add = useCharacterStore((s) => s.add)
  const update = useCharacterStore((s) => s.update)
  const remove = useCharacterStore((s) => s.remove)
  const duplicate = useCharacterStore((s) => s.duplicate)
  const quality = useSettingsStore((s) => s.animationQuality)
  const reduceMotion = useSettingsStore((s) => s.reduceMotion)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<CharacterDraft>(() => defaultDraft('nora'))
  const [touched, setTouched] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [state, setState] = useState<AvatarState>('idle')
  const [emotion, setEmotion] = useState<AvatarEmotion>('neutral')

  const preview = useMemo(() => characterToAssistant(draft), [draft])
  const base = ASSISTANT_MAP[draft.baseId]
  const nameError = validateName(draft.name)
  const savedEditing = editingId ? characters.find((c) => c.id === editingId) : undefined
  const full = !editingId && characters.length >= MAX_CHARACTERS

  const setApp = <K extends keyof Appearance>(k: K, v: Appearance[K]) =>
    setDraft((d) => ({ ...d, appearance: { ...d.appearance, [k]: v } }))

  const startNew = () => {
    setEditingId(null)
    setDraft(defaultDraft('nora'))
    setTouched(false)
    setNotice(null)
  }

  const edit = (c: CustomCharacter) => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = c
    setEditingId(c.id)
    setDraft(rest)
    setTouched(false)
    setNotice(null)
    window.scrollTo?.({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  const changeRole = (baseId: AssistantId) =>
    setDraft((d) => ({ ...d, baseId, personality: defaultTraits(baseId), expressiveness: ASSISTANT_MAP[baseId].expressiveness }))

  const toggleTrait = (t: string) =>
    setDraft((d) => {
      if (d.personality.includes(t)) return { ...d, personality: d.personality.filter((p) => p !== t) }
      if (d.personality.length >= MAX_TRAITS) return d
      return { ...d, personality: [...d.personality, t] }
    })

  const surprise = () => {
    setDraft((d) => randomizeAppearance(d))
    setEmotion('warmth')
  }

  const save = () => {
    setTouched(true)
    if (nameError) return
    if (editingId) {
      const r = update(editingId, draft)
      setNotice(r ? r.error : `«${preview.name}» actualizado.`)
    } else {
      const r = add(draft)
      if ('error' in r) return setNotice(r.error)
      setEditingId(r.id)
      setNotice(`«${preview.name}» guardado en este dispositivo.`)
    }
  }

  const askRemove = async (c: CustomCharacter) => {
    const ok = await confirmAction({
      title: `Eliminar a ${c.name}`,
      description: 'El personaje se borrará de este dispositivo. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      tone: 'danger',
    })
    if (!ok) return
    remove(c.id)
    if (editingId === c.id) startNew()
    setNotice(`«${c.name}» eliminado.`)
  }

  return (
    <div className="mx-auto w-full max-w-[1480px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Estudio de personajes"
        title={editingId ? `Editando a ${preview.name}` : 'Crea tu propio personaje'}
        description="Diseña su aspecto y su carácter sobre uno de los seis roles de TERAPH. El rol decide qué sabe, sus límites y cómo se protege tu privacidad. Sigue siendo una IA."
        actions={
          editingId ? (
            <Button icon={<Plus className="size-4" aria-hidden />} onClick={startNew}>
              Nuevo personaje
            </Button>
          ) : undefined
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* ───────────── Editor ───────────── */}
        <form
          className="flex min-w-0 flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
          aria-label="Editor de personaje"
        >
          <Section title="Identidad">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="char-name" className="text-[13px] font-medium">
                Nombre
              </label>
              <input
                id="char-name"
                value={draft.name}
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                onBlur={() => setTouched(true)}
                placeholder="Por ejemplo: Lía, Marco, Iris…"
                aria-invalid={touched && !!nameError}
                aria-describedby="char-name-help"
                className="h-11 rounded-xl bg-bg px-3.5 text-[15px] text-ink hairline placeholder:text-faint focus:outline-2 focus:outline-primary-soft"
              />
              <span id="char-name-help" className={cx('text-xs', touched && nameError ? 'text-danger' : 'text-faint')}>
                {touched && nameError
                  ? nameError
                  : `Hasta ${MAX_NAME_LENGTH} caracteres. No puede incluir títulos como «Doctora» o «Policía».`}
              </span>
            </div>

            <fieldset className="mt-5">
              <legend className="mb-2 text-[13px] font-medium">Rol base</legend>
              <div role="radiogroup" aria-label="Rol base" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BASE_ROLE_IDS.map((id) => {
                  const a = ASSISTANT_MAP[id]
                  const active = draft.baseId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => changeRole(id)}
                      className={cx(
                        'flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors',
                        active ? 'bg-surface-2 ring-2 ring-primary' : 'bg-bg hairline hover:bg-surface',
                      )}
                    >
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">{a.specialty}</span>
                        <span className={cx('block truncate text-[11.5px]', active ? 'text-ink' : 'text-muted')}>
                          Como {a.name}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-xs text-muted">
                {base.sensitiveDomain
                  ? 'Ámbito sensible: sus conversaciones nunca se guardarán, igual que con el especialista original.'
                  : 'Sus conversaciones seguirán la misma política de historial que el especialista original.'}
              </p>
            </fieldset>

            <fieldset className="mt-5">
              <legend className="mb-2 text-[13px] font-medium">
                Personalidad <span className="font-normal text-faint">(hasta {MAX_TRAITS})</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {PERSONALITY_TRAITS.map((t) => {
                  const on = draft.personality.includes(t)
                  const disabled = !on && draft.personality.length >= MAX_TRAITS
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      disabled={disabled}
                      onClick={() => toggleTrait(t)}
                      className={cx(
                        'inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                        on ? 'bg-surface-2 text-ink ring-2 ring-primary' : 'bg-bg text-muted hairline hover:text-ink',
                      )}
                    >
                      {on && <Check className="size-3.5" aria-hidden />}
                      {t}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="mt-5 flex flex-col gap-2">
              <span className="flex items-center justify-between text-[13px] font-medium">
                Expresividad
                <span className="font-normal text-muted">{Math.round(draft.expressiveness * 100)} %</span>
              </span>
              <Slider
                label="Expresividad de las emociones"
                min={0.3}
                max={1}
                step={0.05}
                value={draft.expressiveness}
                onChange={(v) => setDraft((d) => ({ ...d, expressiveness: v }))}
              />
              <span className="text-xs text-faint">Cuánto se le notan las emociones. Siempre son discretas.</span>
            </div>
          </Section>

          <Section title="Rostro y pelo">
            <SwatchRow
              label="Tono de piel"
              swatches={SKIN_TONES.map((s) => ({ value: s.skin, label: s.label }))}
              value={draft.appearance.skin}
              onChange={(skin) => {
                const tone = SKIN_TONES.find((s) => s.skin === skin)!
                setDraft((d) => ({ ...d, appearance: { ...d.appearance, skin: tone.skin, skinShade: tone.shade } }))
              }}
            />
            <SwatchRow
              label="Color de pelo"
              swatches={HAIR_COLORS}
              value={draft.appearance.hair}
              onChange={(v) => setApp('hair', v)}
            />
            <ChipRow
              label="Peinado"
              options={HAIR_STYLES}
              value={draft.appearance.hairStyle}
              onChange={(v) => setApp('hairStyle', v)}
            />
            <SwatchRow
              label="Color de ojos"
              swatches={EYE_COLORS}
              value={draft.appearance.eyes}
              onChange={(v) => setApp('eyes', v)}
            />
            <ChipRow label="Cejas" options={BROWS} value={draft.appearance.brows} onChange={(v) => setApp('brows', v)} />
          </Section>

          <Section title="Estilo">
            <ChipRow
              label="Prenda"
              options={OUTFIT_STYLES}
              value={draft.appearance.outfitStyle}
              onChange={(v) => setApp('outfitStyle', v)}
            />
            <SwatchRow
              label="Color de la ropa"
              swatches={OUTFIT_COLORS}
              value={draft.appearance.outfit}
              onChange={(v) => setApp('outfit', v)}
            />
            <SwatchRow
              label="Color de acento"
              swatches={ACCENT_COLORS}
              value={draft.color}
              onChange={(v) => setDraft((d) => ({ ...d, color: v, appearance: { ...d.appearance, outfitAccent: v } }))}
            />
            <ChipRow
              label="Accesorio"
              options={ACCESSORIES}
              value={draft.appearance.accessory}
              onChange={(v) => setApp('accessory', v)}
            />
          </Section>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" icon={<Check className="size-4" aria-hidden />} disabled={full}>
              {editingId ? 'Guardar cambios' : 'Guardar personaje'}
            </Button>
            <Button type="button" icon={<Shuffle className="size-4" aria-hidden />} onClick={surprise}>
              Sorpréndeme
            </Button>
            {editingId && savedEditing && (
              <Link
                to={ROUTES.room(savedEditing.baseId, undefined, savedEditing.id)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface px-4 text-sm font-medium hairline hover:bg-surface-2"
              >
                <MessageCircle className="size-4" aria-hidden /> Hablar con {savedEditing.name}
              </Link>
            )}
            {editingId && (
              <Button type="button" variant="ghost" onClick={startNew}>
                Cancelar edición
              </Button>
            )}
            <p role="status" aria-live="polite" className="text-[13px] text-muted">
              {full ? `Has llegado al máximo de ${MAX_CHARACTERS} personajes.` : notice}
            </p>
          </div>
        </form>

        {/* ───────────── Vista previa ───────────── */}
        <aside className="lg:sticky lg:top-6" aria-label="Vista previa del personaje">
          <Card className="overflow-hidden">
            <div className="relative h-[380px] overflow-hidden">
              <EnvironmentScene assistant={preview} />
              <motion.div
                key={draft.appearance.hairStyle + draft.appearance.outfitStyle}
                initial={reduceMotion ? false : { opacity: 0.6, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35 }}
                className="absolute inset-x-0 bottom-0 mx-auto h-[360px] w-[320px]"
              >
                <AvatarEngine
                  assistant={preview}
                  renderer="svg"
                  framing="bust"
                  state={state}
                  emotion={emotion}
                  emotionIntensity={0.75}
                  mouthOpen={state === 'speaking' ? 0.45 : 0}
                  quality={reduceMotion ? 'low' : quality}
                  reducedMotion={reduceMotion}
                  className="h-full w-full"
                />
              </motion.div>
              <span className="absolute top-3 left-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white">
                Vista previa · 2D
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-lg font-semibold tracking-tight">{preview.name}</h2>
                <AIBadge />
              </div>
              <p className="mt-0.5 text-[13px] text-muted">
                {base.specialty} · basado en el rol de {base.name}
              </p>
              {draft.personality.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {draft.personality.map((p) => (
                    <Tag key={p} color={preview.color} soft={preview.colorSoft}>
                      {p}
                    </Tag>
                  ))}
                </div>
              )}

              <p className="mt-5 mb-2 text-xs font-semibold tracking-[0.12em] text-faint uppercase">Probar estado</p>
              <div role="radiogroup" aria-label="Estado de la vista previa" className="flex flex-wrap gap-1.5">
                {PREVIEW_STATES.map((s) => (
                  <PillButton key={s} active={state === s} onClick={() => setState(s)} role="radio">
                    {STATE_LABELS[s]}
                  </PillButton>
                ))}
              </div>
              <p className="mt-4 mb-2 text-xs font-semibold tracking-[0.12em] text-faint uppercase">Probar emoción</p>
              <div role="radiogroup" aria-label="Emoción de la vista previa" className="flex flex-wrap gap-1.5">
                {PREVIEW_EMOTIONS.map((e) => (
                  <PillButton key={e.value} active={emotion === e.value} onClick={() => setEmotion(e.value)} role="radio">
                    {e.label}
                  </PillButton>
                ))}
              </div>
              <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-faint">
                <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                La versión 3D de los personajes propios llegará cuando exista el modelo base definitivo.
              </p>
            </div>
          </Card>
        </aside>
      </div>

      {/* ───────────── Galería ───────────── */}
      <section className="mt-12" aria-labelledby="my-characters">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="my-characters" className="text-xl font-semibold tracking-tight">
            Mis personajes
          </h2>
          <span className="text-[13px] text-muted">
            {characters.length} / {MAX_CHARACTERS} · guardados solo en este dispositivo
          </span>
        </div>
        {characters.length === 0 ? (
          <EmptyState
            icon={<UserRound className="size-5" aria-hidden />}
            title="Todavía no has creado personajes"
            text="Ponle nombre, elige su rol y su aspecto, y pulsa «Guardar personaje»."
          />
        ) : (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {characters.map((c) => {
              const a = characterToAssistant(c)
              return (
                <li key={c.id}>
                  <Card className={cx('overflow-hidden', editingId === c.id && 'ring-2 ring-primary')}>
                    <div
                      className="relative h-36 overflow-hidden"
                      style={{
                        background: `radial-gradient(90% 100% at 50% 0%, color-mix(in oklab, ${a.environment.base} 70%, ${a.color} 30%) 0%, ${a.environment.base} 70%)`,
                      }}
                    >
                      <div className="absolute inset-x-0 -bottom-2 mx-auto h-40 w-40">
                        <AvatarEngine
                          assistant={a}
                          framing="portrait"
                          showStateFx={false}
                          quality="low"
                          className="h-full w-full"
                        />
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="truncate font-semibold">{c.name}</h3>
                      <p className="truncate text-xs text-muted">{ASSISTANT_MAP[c.baseId].specialty}</p>
                      <div className="mt-3 flex items-center gap-1">
                        <Link
                          to={ROUTES.room(c.baseId, undefined, c.id)}
                          aria-label={`Hablar con ${c.name}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-[13px] font-medium text-white hover:brightness-110"
                        >
                          <MessageCircle className="size-3.5" aria-hidden /> Hablar
                        </Link>
                        <Button
                          size="sm"
                          icon={<Pencil className="size-3.5" aria-hidden />}
                          onClick={() => edit(c)}
                          aria-label={`Editar a ${c.name}`}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={characters.length >= MAX_CHARACTERS}
                          onClick={() => setNotice(duplicate(c.id) ? `Copia de «${c.name}» creada.` : 'No se pudo duplicar.')}
                          aria-label={`Duplicar a ${c.name}`}
                          title="Duplicar"
                          icon={<Copy className="size-3.5" aria-hidden />}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void askRemove(c)}
                          aria-label={`Eliminar a ${c.name}`}
                          title="Eliminar"
                          icon={<Trash2 className="size-3.5" aria-hidden />}
                        />
                      </div>
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ───────────── Piezas del editor ───────────── */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-5 lg:p-6">
      <h2 className="mb-4 text-[15px] font-semibold tracking-tight">{title}</h2>
      <div className="flex flex-col">{children}</div>
    </Card>
  )
}

function SwatchRow({
  label,
  swatches,
  value,
  onChange,
}: {
  label: string
  swatches: Swatch[]
  value: string
  onChange: (v: string) => void
}) {
  const current = swatches.find((s) => s.value.toLowerCase() === value.toLowerCase())
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-2 flex items-center justify-between text-[13px] font-medium">
        {label}
        <span className="font-normal text-muted">{current?.label ?? 'Personalizado'}</span>
      </p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {swatches.map((s) => {
          const active = s.value.toLowerCase() === value.toLowerCase()
          return (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={s.label}
              title={s.label}
              onClick={() => onChange(s.value)}
              className={cx(
                'size-8 cursor-pointer rounded-full transition-transform hover:scale-110',
                active ? 'ring-2 ring-primary ring-offset-2 ring-offset-bg-2' : 'ring-1 ring-black/20 ring-inset',
              )}
              style={{ backgroundColor: s.value }}
            />
          )
        })}
      </div>
    </div>
  )
}

function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-2 text-[13px] font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <PillButton key={o.value} role="radio" active={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </PillButton>
        ))}
      </div>
    </div>
  )
}

function PillButton({
  active,
  onClick,
  role,
  children,
}: {
  active: boolean
  onClick: () => void
  role?: 'radio'
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? active : undefined}
      aria-pressed={role ? undefined : active}
      onClick={onClick}
      className={cx(
        'cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors',
        active ? 'bg-surface-2 text-ink ring-2 ring-primary' : 'bg-bg text-muted hairline hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}
