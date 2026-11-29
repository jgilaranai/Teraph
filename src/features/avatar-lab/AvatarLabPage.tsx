import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FlaskConical, Play, RotateCcw } from 'lucide-react'
import { ASSISTANTS, ASSISTANT_MAP } from '@/config/assistants'
import type { AnimationQuality, AssistantId, AvatarEmotion, AvatarState } from '@/core/types'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { EnvironmentScene } from '@/features/avatars/EnvironmentScene'
import { AvatarDebugOverlay } from '@/features/avatars/three/AvatarDebugOverlay'
import { useAvatarDebugStore, type CameraFraming, type LightingPreset } from '@/features/avatars/three/avatarDebugStore'
import { REQUIRED_CLIPS } from '@/features/avatars/three/animationPlan'
import { VISEMES, type Viseme } from '@/features/avatars/rig/blendshapes'
import { mouthFromWord } from '@/features/conversations/useConversationEngine'
import { Button, cx, PageHeader, Segmented, Slider, Switch } from '@/components/ui'

/**
 * Avatar Lab (solo desarrollo): evaluar personajes sin una conversación completa.
 * No aparece en la build de producción (la ruta solo se registra con import.meta.env.DEV).
 */
const STATES: AvatarState[] = ['idle', 'listening', 'thinking', 'speaking', 'error']
const EMOTIONS: AvatarEmotion[] = ['neutral', 'attentive', 'empathy', 'concern', 'calm', 'warmth', 'curiosity', 'serious']
const SAMPLE = 'Hola, soy Sofía. Vamos a respirar juntas: inhala despacio, mantén el aire y suéltalo poco a poco.'

export default function AvatarLabPage() {
  const lab = useAvatarDebugStore((s) => s.lab)
  const setLab = useAvatarDebugStore((s) => s.setLab)
  const resetLab = useAvatarDebugStore((s) => s.resetLab)
  const [assistantId, setAssistantId] = useState<AssistantId>('sofia')
  const [state, setState] = useState<AvatarState>('idle')
  const [emotion, setEmotion] = useState<AvatarEmotion>('neutral')
  const [intensity, setIntensity] = useState(0.75)
  const [quality, setQuality] = useState<AnimationQuality>('high')
  const [use3D, setUse3D] = useState(true)
  const [compare, setCompare] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [debug, setDebug] = useState(true)
  const [reaction, setReaction] = useState(0)
  const [phrase, setPhrase] = useState(SAMPLE)
  const [speech, setSpeech] = useState('')
  const [mouth, setMouth] = useState(0)
  const timer = useRef<number | null>(null)
  const a = ASSISTANT_MAP[assistantId]

  useEffect(() => () => resetLab(), [resetLab])
  useEffect(() => () => void (timer.current && window.clearInterval(timer.current)), [])

  /** Simula una respuesta en streaming: estado «speaking» y texto que crece palabra a palabra. */
  const speak = () => {
    if (timer.current) window.clearInterval(timer.current)
    const words = phrase.split(/(\s+)/).filter(Boolean)
    let i = 0
    let acc = ''
    setSpeech('')
    setState('speaking')
    timer.current = window.setInterval(() => {
      if (i >= words.length) {
        window.clearInterval(timer.current!)
        timer.current = null
        setMouth(0)
        window.setTimeout(() => setState('idle'), 400)
        return
      }
      acc += words[i]
      setSpeech(acc)
      setMouth(mouthFromWord(words[i]!))
      i++
    }, 90)
  }

  const avatar = (renderer: 'svg' | 'three') => (
    <AvatarEngine
      assistant={a}
      state={state}
      emotion={emotion}
      emotionIntensity={intensity}
      reactionId={reaction}
      mouthOpen={mouth}
      speech={speech}
      quality={quality}
      framing={lab.framing}
      renderer={renderer}
      reducedMotion={reduced}
      lab
      debug={renderer === 'three' || !use3D ? debug : false}
      className="h-full w-full"
    />
  )

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Escenario */}
      <section className="relative min-w-0 flex-1 overflow-hidden" aria-label="Escenario del avatar">
        <EnvironmentScene assistant={a} />
        <div className={cx('relative z-10 grid h-full', compare ? 'grid-cols-2' : 'grid-cols-1')}>
          {compare && (
            <div className="relative border-r border-white/10">
              <p className="absolute top-3 left-4 z-20 rounded-full bg-black/40 px-2.5 py-1 text-xs text-white/85">SVG</p>
              {avatar('svg')}
            </div>
          )}
          <div className="relative">
            {compare && (
              <p className="absolute top-3 left-4 z-20 rounded-full bg-black/40 px-2.5 py-1 text-xs text-white/85">
                {use3D ? '3D (prototipo)' : 'SVG'}
              </p>
            )}
            {avatar(use3D ? 'three' : 'svg')}
          </div>
        </div>
        {debug && <AvatarDebugOverlay className="absolute right-4 bottom-4 z-30 w-[22rem]" />}
        {a.avatar.model?.status === 'placeholder' && use3D && (
          <p className="absolute bottom-4 left-4 z-30 max-w-xs rounded-xl bg-black/50 px-3 py-2 text-xs text-white/85 backdrop-blur">
            <strong>Modelo provisional.</strong> Personaje procedural para validar el motor; no es el diseño artístico definitivo.
          </p>
        )}
      </section>

      {/* Controles */}
      <aside
        className="w-[360px] shrink-0 overflow-y-auto border-l border-line bg-bg-2 p-5"
        aria-label="Controles del laboratorio"
      >
        <PageHeader eyebrow="Desarrollo" title="Avatar Lab" />
        <p className="-mt-6 mb-5 flex items-center gap-2 text-xs text-muted">
          <FlaskConical className="size-3.5 text-warning" aria-hidden /> Solo disponible en modo desarrollo.
        </p>

        <Group title="Personaje">
          <select
            aria-label="Personaje"
            value={assistantId}
            onChange={(e) => setAssistantId(e.target.value as AssistantId)}
            className="h-9 w-full rounded-lg bg-bg px-2 text-sm hairline"
          >
            {ASSISTANTS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} {x.avatar.model ? '· 3D (prototipo)' : '· solo SVG'}
              </option>
            ))}
          </select>
          <Row label="Renderizado 3D">
            <Switch label="Renderizado 3D" checked={use3D} onChange={setUse3D} />
          </Row>
          <Row label="Comparar SVG y 3D">
            <Switch label="Comparar SVG y 3D" checked={compare} onChange={setCompare} />
          </Row>
          <Row label="Simular fallo de carga">
            <Switch
              label="Simular fallo de carga del modelo"
              checked={lab.simulateLoadError}
              onChange={(v) => setLab({ simulateLoadError: v })}
            />
          </Row>
        </Group>

        <Group title="Estado conversacional">
          <Chips items={STATES} value={state} onChange={setState} label="Estado" />
        </Group>

        <Group title="Emoción">
          <Chips items={EMOTIONS} value={emotion} onChange={setEmotion} label="Emoción" />
          <Row label={`Intensidad · ${intensity.toFixed(2)}`}>
            <Slider
              label="Intensidad emocional"
              min={0}
              max={1}
              step={0.05}
              value={intensity}
              onChange={setIntensity}
              className="w-36"
            />
          </Row>
          <Button size="sm" variant="secondary" onClick={() => setReaction((r) => r + 1)}>
            Asentir (reacción)
          </Button>
        </Group>

        <Group title="Animaciones">
          <div className="flex flex-wrap gap-1.5">
            {REQUIRED_CLIPS.map((c) => (
              <button
                key={c}
                onClick={() => setLab({ playClip: { name: c, nonce: Date.now() } })}
                className="cursor-pointer rounded-lg bg-surface px-2 py-1 font-mono text-[11px] hover:bg-surface-2"
              >
                <Play className="mr-1 inline size-3" aria-hidden />
                {c}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Parpadeo">
          <Row label="Parpadeo automático">
            <Switch label="Parpadeo automático" checked={lab.autoBlink} onChange={(v) => setLab({ autoBlink: v })} />
          </Row>
          <Button size="sm" variant="secondary" onClick={() => setLab({ blinkNonce: lab.blinkNonce + 1 })}>
            Parpadear ahora
          </Button>
        </Group>

        <Group title="Labios (visemas)">
          <select
            aria-label="Visema manual"
            value={lab.manualViseme ?? ''}
            onChange={(e) => setLab({ manualViseme: (e.target.value || null) as Viseme | null })}
            className="h-9 w-full rounded-lg bg-bg px-2 font-mono text-xs hairline"
          >
            <option value="">— automático —</option>
            {VISEMES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Frase de prueba"
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            rows={3}
            className="w-full rounded-lg bg-bg p-2 text-xs hairline"
          />
          <Button size="sm" variant="primary" onClick={speak} icon={<Play className="size-3.5" />}>
            Decir frase (visemas desde texto)
          </Button>
        </Group>

        <Group title="Iluminación">
          <Segmented<LightingPreset>
            label="Iluminación"
            value={lab.lighting}
            onChange={(v) => setLab({ lighting: v })}
            options={[
              { value: 'calm', label: 'Calma' },
              { value: 'neutral', label: 'Neutra' },
              { value: 'contrast', label: 'Contraste' },
            ]}
          />
        </Group>

        <Group title="Cámara">
          <Segmented<CameraFraming>
            label="Encuadre"
            value={lab.framing}
            onChange={(v) => setLab({ framing: v })}
            options={[
              { value: 'bust', label: 'Busto' },
              { value: 'portrait', label: 'Primer plano' },
            ]}
          />
          <Row label={`Distancia · ×${lab.cameraDistance.toFixed(2)}`}>
            <Slider
              label="Distancia de cámara"
              min={0.6}
              max={1.6}
              step={0.05}
              value={lab.cameraDistance}
              onChange={(v) => setLab({ cameraDistance: v })}
              className="w-36"
            />
          </Row>
          <Row label={`Altura · ${lab.cameraHeight.toFixed(2)} m`}>
            <Slider
              label="Altura de cámara"
              min={-0.15}
              max={0.15}
              step={0.01}
              value={lab.cameraHeight}
              onChange={(v) => setLab({ cameraHeight: v })}
              className="w-36"
            />
          </Row>
          <Row label={`Giro · ${lab.cameraYaw}°`}>
            <Slider
              label="Giro de cámara"
              min={-40}
              max={40}
              step={1}
              value={lab.cameraYaw}
              onChange={(v) => setLab({ cameraYaw: v })}
              className="w-36"
            />
          </Row>
        </Group>

        <Group title="Rendimiento">
          <Segmented<AnimationQuality>
            label="Calidad gráfica"
            value={quality}
            onChange={setQuality}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
          <Row label="Bajada automática de calidad">
            <Switch label="Bajada automática de calidad" checked={lab.autoQuality} onChange={(v) => setLab({ autoQuality: v })} />
          </Row>
          <Row label="Movimiento reducido">
            <Switch label="Movimiento reducido" checked={reduced} onChange={setReduced} />
          </Row>
          <Row label="Depuración">
            <Switch label="Mostrar depuración" checked={debug} onChange={setDebug} />
          </Row>
        </Group>

        <Button
          size="sm"
          variant="ghost"
          icon={<RotateCcw className="size-3.5" />}
          onClick={() => {
            resetLab()
            setState('idle')
            setEmotion('neutral')
            setIntensity(0.75)
            setQuality('high')
            setReduced(false)
          }}
        >
          Restablecer
        </Button>
      </aside>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5 flex flex-col gap-2.5 border-b border-line pb-5 last:border-0">
      <h2 className="text-[11px] font-semibold tracking-[0.12em] text-faint uppercase">{title}</h2>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </div>
  )
}

function Chips<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly T[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <button
          key={it}
          role="radio"
          aria-checked={it === value}
          onClick={() => onChange(it)}
          className={cx(
            'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
            it === value ? 'bg-surface-2 text-ink ring-2 ring-primary' : 'bg-surface text-ink/85 hover:bg-surface-2',
          )}
        >
          {it}
        </button>
      ))}
    </div>
  )
}
