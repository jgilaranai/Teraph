import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  ArrowLeft,
  Box,
  Download,
  Eye,
  FileUp,
  FlaskConical,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Trash2,
  Unplug,
} from 'lucide-react'
import type { AnimationQuality, AvatarEmotion, AvatarState } from '@/core/types'
import { ASSISTANT_MAP } from '@/config/assistants'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { STATE_LABELS } from '@/features/avatars/types'
import { VISEMES } from '@/features/avatars/rig/blendshapes'
import { mouthFromWord } from '@/features/conversations/useConversationEngine'
import { assetManager, parseModel } from '@/features/avatars/engine/AssetManager'
import { importedDefinition, listAvatarDefinitions } from '@/features/avatars/engine/avatarRegistry'
import { CAMERA_PRESETS } from '@/features/avatars/engine/CameraController'
import { ENVIRONMENTS } from '@/features/avatars/engine/EnvironmentController'
import { EXPRESSION_PRESETS, FACE_CHANNELS } from '@/features/avatars/engine/ExpressionController'
import { EMOTION_LABELS } from '@/services/emotion'
import { LIGHTING_PRESETS } from '@/features/avatars/engine/LightingController'
import { MODEL_LIMITS, validateModelFile, type ContainerReport } from '@/features/avatars/engine/modelValidation'
import { studioConfigJson, useEngineStore, type StudioControls } from '@/features/avatars/engine/engineStore'
import type { AvatarDefinition, CameraPresetId, EnvironmentId, LightingPresetId } from '@/features/avatars/engine/types'
import { cx, Segmented, Slider, Switch } from '@/components/ui'

/**
 * TERAPH Avatar Studio (SOLO DESARROLLO: la ruta no existe en producción).
 * Editor del motor 3D: modelos y recursos a la izquierda, visor en el centro,
 * propiedades a la derecha y animación + métricas abajo.
 */

const STATES: AvatarState[] = ['idle', 'listening', 'thinking', 'speaking', 'error']
const SAMPLE = 'Hola, soy Sofía. Vamos a respirar juntas: inhala despacio, mantén el aire y suéltalo poco a poco.'
const sofia = ASSISTANT_MAP.sofia
const EMOTION_CHOICES: { value: AvatarEmotion; label: string }[] = [
  { value: 'neutral', label: 'Neutral' },
  ...(['warmth', 'empathy', 'concern', 'curiosity', 'calm', 'attentive', 'serious'] as const).map((e) => ({
    value: e,
    label: e === 'attentive' ? 'Atención' : EMOTION_LABELS[e],
  })),
]

const fmtBytes = (b?: number) =>
  b === undefined ? '—' : b > 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`

export default function AvatarStudioPage() {
  const studio = useEngineStore((s) => s.studio)
  const setStudio = useEngineStore((s) => s.setStudio)
  const resetStudio = useEngineStore((s) => s.resetStudio)
  const t = useEngineStore((s) => s.telemetry)

  const [imports, setImports] = useState<AvatarDefinition[]>([])
  const [selectedId, setSelectedId] = useState('sofia')
  const [report, setReport] = useState<{ name: string; report: ContainerReport; error?: string } | null>(null)
  const [importing, setImporting] = useState(false)
  const [state, setState] = useState<AvatarState>('idle')
  const [emotion, setEmotion] = useState<AvatarEmotion>('neutral')
  const [intensity, setIntensity] = useState(0.75)
  const [quality, setQuality] = useState<AnimationQuality>('high')
  const [compare, setCompare] = useState(false)
  const [reaction, setReaction] = useState(0)
  const [phrase, setPhrase] = useState(SAMPLE)
  const [speech, setSpeech] = useState('')
  const [mouth, setMouth] = useState(0)
  const [clip, setClip] = useState('')
  const [transFrom, setTransFrom] = useState<AvatarEmotion>('warmth')
  const [transTo, setTransTo] = useState<AvatarEmotion>('concern')
  const [transitionStep, setTransitionStep] = useState<string | null>(null)
  const transTimers = useRef<number[]>([])
  const stopTransition = () => {
    transTimers.current.forEach((id) => window.clearTimeout(id))
    transTimers.current = []
    setTransitionStep(null)
  }
  /** Prueba de transición: origen (2,5 s) → destino (3 s) → vuelta progresiva a neutral. */
  const runTransition = () => {
    stopTransition()
    const label = (e: AvatarEmotion) => EMOTION_CHOICES.find((x) => x.value === e)?.label ?? e
    setEmotion(transFrom)
    setTransitionStep(label(transFrom))
    transTimers.current = [
      window.setTimeout(() => {
        setEmotion(transTo)
        setTransitionStep(label(transTo))
      }, 2500),
      window.setTimeout(() => {
        setEmotion('neutral')
        setTransitionStep('vuelta a neutral')
      }, 5500),
      window.setTimeout(() => setTransitionStep(null), 7000),
    ]
  }
  useEffect(() => () => transTimers.current.forEach((id) => window.clearTimeout(id)), [])
  const [rendererKind, setRendererKind] = useState<'three' | 'svg'>('svg')
  const timer = useRef<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const definitions = useMemo(() => [...listAvatarDefinitions(), ...imports], [imports])
  const def = definitions.find((d) => d.id === selectedId) ?? definitions[0]!

  useEffect(() => {
    document.title = 'Avatar Studio · TERAPH (desarrollo)'
    // No se borra la telemetría aquí: en StrictMode este efecto se desmonta y remonta al abrir
    // y borraría lo que el motor (otro árbol de React, el de R3F) acaba de publicar.
    return () => {
      resetStudio()
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [resetStudio])

  // Los modelos importados viven en memoria mientras el Studio está abierto.
  const importsRef = useRef(imports)
  importsRef.current = imports
  useEffect(
    () => () => {
      for (const d of importsRef.current) {
        assetManager.release(d.model.url)
        assetManager.evict(d.model.url)
      }
    },
    [],
  )

  const selectModel = (id: string) => {
    useEngineStore.getState().clearTelemetry()
    setSelectedId(id)
    setClip('')
    const d = definitions.find((x) => x.id === id)
    if (d) setStudio({ environment: d.environment, lighting: d.lighting, cameraPreset: d.camera.preset })
  }

  const onFile = async (file: File) => {
    setImporting(true)
    try {
      if (file.size > MODEL_LIMITS.maxBytes) {
        setReport({
          name: file.name,
          report: validateModelFile(new ArrayBuffer(0), file.name),
          error: 'Archivo de más de 30 MB.',
        })
        return
      }
      const buffer = await file.arrayBuffer()
      const r = validateModelFile(buffer, file.name)
      setReport({ name: file.name, report: r })
      if (!r.ok) return
      const key = `import:${Date.now().toString(36)}:${file.name.replace(/[^\w.-]/g, '_').slice(0, 40)}`
      const model = await parseModel(buffer, file.name, key)
      assetManager.put(model)
      assetManager.acquire(key) // el Studio lo mantiene mientras esté en la lista
      const d = importedDefinition(key, file.name, key, r.format ?? 'glb', buffer.byteLength)
      setImports((list) => [...list, d])
      useEngineStore.getState().clearTelemetry()
      setSelectedId(key)
      setStudio({ environment: 'none', lighting: 'studio', cameraPreset: 'medium' })
    } catch (e) {
      setReport((prev) => (prev ? { ...prev, error: e instanceof Error ? e.message : 'No se pudo leer el modelo.' } : prev))
    } finally {
      setImporting(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const removeImport = (id: string) => {
    assetManager.release(id)
    assetManager.evict(id)
    setImports((list) => list.filter((d) => d.id !== id))
    if (selectedId === id) selectModel('sofia')
  }

  /** Respuesta simulada en streaming: estado «speaking» y texto que crece palabra a palabra. */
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

  const stopSpeech = () => {
    if (timer.current) window.clearInterval(timer.current)
    timer.current = null
    setMouth(0)
    setSpeech('')
    setState('idle')
  }

  const exportJson = () => {
    const json = studioConfigJson(def.id, quality, studio, {
      model: { label: def.label, format: def.model.format, status: def.status, bytes: t.modelBytes },
      boneMap: t.boneMap,
      clips: t.clips?.map((c) => c.name),
      missingMorphs: t.missingMorphs,
      preview: { state, emotion, intensity },
    })
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `teraph-avatar-${def.id.replace(/[^\w-]/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Controles táctiles / ratón del visor: arrastrar = orbitar, rueda = zoom.
  const drag = useRef<{ x: number; y: number } | null>(null)
  const viewportHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      drag.current = { x: e.clientX, y: e.clientY }
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag.current) return
      const s = useEngineStore.getState().studio
      const dx = e.clientX - drag.current.x
      const dy = e.clientY - drag.current.y
      drag.current = { x: e.clientX, y: e.clientY }
      setStudio({
        orbitYaw: Math.max(-180, Math.min(180, s.orbitYaw - dx * 0.4)),
        orbitPitch: Math.max(-25, Math.min(35, s.orbitPitch + dy * 0.25)),
      })
    },
    onPointerUp: () => (drag.current = null),
    onWheel: (e: React.WheelEvent) => {
      const s = useEngineStore.getState().studio
      setStudio({ zoom: Math.max(0.4, Math.min(2.5, s.zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08))) })
    },
  }

  const avatar = (renderer: 'svg' | 'three') => (
    <AvatarEngine
      assistant={{ ...sofia, name: def.status === 'imported' ? def.label : sofia.name }}
      definition={def}
      state={state}
      emotion={emotion}
      emotionIntensity={intensity}
      reactionId={reaction}
      mouthOpen={mouth}
      speech={speech}
      quality={quality}
      framing="bust"
      renderer={renderer}
      studio
      debug={renderer === 'three'}
      onRendererChange={renderer === 'three' ? setRendererKind : undefined}
      className="h-full w-full"
    />
  )

  const set =
    <K extends keyof StudioControls>(k: K) =>
    (v: StudioControls[K]) =>
      setStudio({ [k]: v } as Partial<StudioControls>)
  const setMorph = (name: string, v: number | null) => {
    const morphs = { ...studio.morphs }
    if (v === null) delete morphs[name]
    else morphs[name] = v
    setStudio({ morphs })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-ink" data-studio>
      {/* Barra superior */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-bg-2 px-3">
        <Link to="/inicio" className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] text-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> TERAPH
        </Link>
        <h1 className="flex items-center gap-2 text-[14px] font-semibold tracking-tight">
          <Box className="size-4 text-primary-soft" aria-hidden /> Avatar Studio
        </h1>
        <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
          <FlaskConical className="size-3" aria-hidden /> Solo desarrollo
        </span>
        <span className="truncate text-[13px] text-muted" data-testid="studio-model">
          {def.label}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Segmented
            label="Calidad gráfica"
            value={quality}
            onChange={setQuality}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
          <ToolButton active={compare} onClick={() => setCompare((c) => !c)} icon={<Eye className="size-3.5" />}>
            Comparar SVG / 3D
          </ToolButton>
          {(def.id === 'sofia' || def.id === 'sofia-v2') && (
            <ToolButton
              onClick={() => selectModel(def.id === 'sofia' ? 'sofia-v2' : 'sofia')}
              icon={<Repeat className="size-3.5" />}
            >
              {def.id === 'sofia' ? 'Ver V2 (anterior)' : 'Ver V3'}
            </ToolButton>
          )}
          <ToolButton onClick={() => resetStudio()} icon={<RotateCcw className="size-3.5" />}>
            Restablecer
          </ToolButton>
          <ToolButton onClick={exportJson} icon={<Download className="size-3.5" />}>
            Exportar JSON
          </ToolButton>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)_320px] grid-rows-[minmax(0,1fr)_230px]">
        {/* ───── Panel izquierdo: modelos y recursos ───── */}
        <aside className="row-span-2 overflow-y-auto border-r border-line bg-bg-2" aria-label="Modelos y recursos" tabIndex={0}>
          <Panel title="Modelos">
            <ul className="flex flex-col gap-1">
              {definitions.map((d) => (
                <li key={d.id} className="flex items-center gap-1">
                  <button
                    onClick={() => selectModel(d.id)}
                    aria-current={d.id === def.id || undefined}
                    className={cx(
                      'flex min-w-0 flex-1 cursor-pointer flex-col rounded-lg px-2.5 py-1.5 text-left',
                      d.id === def.id ? 'bg-surface-2 ring-1 ring-primary' : 'hover:bg-surface',
                    )}
                  >
                    <span className="truncate text-[13px] font-medium">{d.label}</span>
                    <span className={cx('text-[11px]', d.id === def.id ? 'text-ink' : 'text-muted')}>
                      {d.status === 'placeholder' ? 'Provisional' : d.status === 'imported' ? 'Importado (local)' : 'Definitivo'}{' '}
                      · {d.model.format.toUpperCase()}
                    </span>
                  </button>
                  {d.status === 'imported' && (
                    <button
                      onClick={() => removeImport(d.id)}
                      aria-label={`Quitar ${d.label}`}
                      className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-danger"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <input
              ref={fileInput}
              type="file"
              accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
              className="sr-only"
              aria-label="Importar modelo GLB o GLTF"
              data-testid="studio-import"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onFile(f)
              }}
            />
            <button
              onClick={() => fileInput.current?.click()}
              disabled={importing}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong py-2 text-[12.5px] text-muted hover:text-ink disabled:opacity-50"
            >
              <FileUp className="size-3.5" aria-hidden /> {importing ? 'Validando…' : 'Importar GLB / GLTF local'}
            </button>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">
              Solo en memoria. Sin recursos externos ni peticiones de red. Máx. 30 MB y 300.000 triángulos.
            </p>
            {report && (
              <div role="status" className="mt-2 rounded-lg bg-bg p-2 text-[11.5px] hairline" data-testid="import-report">
                <p className="font-medium">
                  {report.report.ok && !report.error ? '✓ Válido' : '✗ Rechazado'}: {report.name}
                </p>
                {[...report.report.errors, ...(report.error ? [report.error] : [])].map((e) => (
                  <p key={e} className="mt-1 text-danger">
                    {e}
                  </p>
                ))}
                {report.report.warnings.map((w) => (
                  <p key={w} className="mt-1 text-warning">
                    {w}
                  </p>
                ))}
              </div>
            )}
          </Panel>

          <Panel title={`Huesos (${t.bones?.length ?? 0})`}>
            <p className="mb-1.5 text-[11px] text-muted">Mapeo usado por el motor:</p>
            <ul className="mb-2 grid grid-cols-2 gap-x-2 font-mono text-[11px]">
              {['head', 'neck', 'spine', 'chest', 'leftEye', 'rightEye', 'jaw'].map((k) => (
                <li key={k} className="truncate">
                  <span className="text-muted">{k}:</span> {t.boneMap?.[k] ?? '—'}
                </li>
              ))}
            </ul>
            <ul
              className="max-h-32 overflow-y-auto font-mono text-[11px] text-muted"
              data-testid="bone-list"
              tabIndex={0}
              aria-label="Lista de huesos"
            >
              {t.bones?.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Panel>

          <Panel title={`Morph targets (${t.morphTargets?.length ?? 0})`}>
            {!!t.missingMorphs?.length && (
              <p className="mb-1.5 text-[11px] text-warning">
                Faltan {t.missingMorphs.length} canales estándar: el motor los ignora sin error.
              </p>
            )}
            <ul
              className="max-h-56 overflow-y-auto font-mono text-[11px]"
              data-testid="morph-list"
              tabIndex={0}
              aria-label="Lista de morph targets con su peso actual"
            >
              {t.morphTargets?.map((m) => (
                <li key={m} className="flex items-center gap-2">
                  <span className="w-32 truncate">{m}</span>
                  <span className="h-1 flex-1 overflow-hidden rounded bg-surface-2">
                    <span className="block h-full bg-primary" style={{ width: `${(t.weights?.[m] ?? 0) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={`Animaciones (${t.clips?.length ?? 0})`}>
            <ul className="font-mono text-[11px]">
              {t.clips?.map((c) => (
                <li key={c.name} className="flex justify-between gap-2">
                  <span className="truncate">{c.name}</span>
                  <span className="text-muted">{c.duration}s</span>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>

        {/* ───── Visor ───── */}
        <section
          className="relative min-w-0 overflow-hidden"
          aria-label="Visor 3D"
          style={{ background: studio.background === 'transparent' ? 'var(--color-bg)' : studio.background }}
        >
          <div
            className={cx('grid h-full touch-none', compare ? 'grid-cols-2' : 'grid-cols-1')}
            {...viewportHandlers}
            data-testid="viewport"
          >
            {compare && (
              <div className="relative border-r border-white/10">
                <Badge>SVG</Badge>
                {avatar('svg')}
              </div>
            )}
            <div className="relative">
              <Badge>{rendererKind === 'three' ? '3D' : 'SVG (fallback)'}</Badge>
              {avatar('three')}
            </div>
          </div>
          {def.status === 'placeholder' && (
            <p className="pointer-events-none absolute bottom-3 left-3 max-w-xs rounded-lg bg-black/55 px-3 py-2 text-[11.5px] text-white/90">
              <strong>Modelo provisional.</strong> Procedural, para validar el motor. No es el diseño definitivo.
            </p>
          )}
          {t.fallbackReason && (
            <p role="alert" className="absolute top-3 right-3 max-w-xs rounded-lg bg-black/70 px-3 py-2 text-[11.5px] text-white">
              Fallback SVG: {t.fallbackReason}
            </p>
          )}
          <p className="pointer-events-none absolute right-3 bottom-3 rounded-md bg-black/45 px-2 py-1 text-[11px] text-white/85">
            Arrastrar: orbitar · Rueda: zoom
          </p>
        </section>

        {/* ───── Panel derecho: propiedades ───── */}
        <aside className="row-span-2 overflow-y-auto border-l border-line bg-bg-2" aria-label="Propiedades" tabIndex={0}>
          <Panel title="Estado conversacional">
            <Chips
              label="Estado"
              items={STATES.map((s) => ({ value: s, label: STATE_LABELS[s] }))}
              value={state}
              onChange={setState}
            />
            <button
              onClick={() => setReaction((r) => r + 1)}
              className="mt-2 cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
            >
              Asentir (reacción)
            </button>
          </Panel>

          <Panel title="Emociones (clips V3)" testId="emotion-panel">
            {t.emotionClips && t.emotionClips.length > 0 ? (
              <>
                <Chips
                  label="Emoción del clip"
                  items={EMOTION_CHOICES.map((e) => ({ value: e.value, label: e.label }))}
                  value={emotion}
                  onChange={(e) => {
                    stopTransition()
                    setEmotion(e)
                  }}
                />
                <Field label="Intensidad" value={`${Math.round(intensity * 100)} %`}>
                  <Slider
                    label="Intensidad del clip emocional"
                    min={0}
                    max={1}
                    step={0.05}
                    value={intensity}
                    onChange={setIntensity}
                  />
                </Field>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setStudio({ emotionOnce: { emotion, intensity, nonce: Date.now() } })}
                    disabled={emotion === 'neutral'}
                    className="flex cursor-pointer items-center gap-1 rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2 disabled:opacity-40"
                  >
                    <Play className="size-3" aria-hidden /> Reproducir clip completo
                  </button>
                  <button
                    onClick={() => {
                      stopTransition()
                      setEmotion('neutral')
                      setStudio({ emotionStopNonce: studio.emotionStopNonce + 1 })
                    }}
                    className="flex cursor-pointer items-center gap-1 rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
                  >
                    <Square className="size-3" aria-hidden /> Detener (vuelta a neutral)
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-[12px]">
                  <label className="sr-only" htmlFor="trans-from">
                    Emoción de origen
                  </label>
                  <select
                    id="trans-from"
                    value={transFrom}
                    onChange={(e) => setTransFrom(e.target.value as AvatarEmotion)}
                    className="h-7 min-w-0 flex-1 rounded-md bg-bg px-1 hairline"
                  >
                    {EMOTION_CHOICES.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                  <span aria-hidden>→</span>
                  <label className="sr-only" htmlFor="trans-to">
                    Emoción de destino
                  </label>
                  <select
                    id="trans-to"
                    value={transTo}
                    onChange={(e) => setTransTo(e.target.value as AvatarEmotion)}
                    className="h-7 min-w-0 flex-1 rounded-md bg-bg px-1 hairline"
                  >
                    {EMOTION_CHOICES.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={runTransition}
                  className="mt-1.5 cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
                >
                  {transitionStep ? `Transición: ${transitionStep}` : 'Probar transición'}
                </button>
                <Toggle
                  label="Capa de clips emocionales"
                  checked={studio.emotionClipsEnabled}
                  onChange={set('emotionClipsEnabled')}
                />
                <ul className="mt-2 font-mono text-[11px]" data-testid="emotion-weights" aria-label="Peso de cada emoción">
                  {EMOTION_CHOICES.filter((e) => e.value !== 'neutral').map((e) => {
                    const w = t.emotionLayer?.weights?.[e.value] ?? 0
                    return (
                      <li key={e.value} className="flex items-center gap-2">
                        <span className="w-24 truncate">{e.label}</span>
                        <span className="h-1 flex-1 overflow-hidden rounded bg-surface-2">
                          <span className="block h-full bg-primary" style={{ width: `${w * 100}%` }} />
                        </span>
                        <span className="w-8 text-right text-muted">{Math.round(w * 100)}</span>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-1 text-[11px] text-muted">
                  Clip activo:{' '}
                  {t.emotionLayer?.active
                    ? `${t.emotionLayer.active.clip} (${t.emotionLayer.active.mode === 'once' ? 'una vez' : 'sostenido'})`
                    : '—'}
                </p>
              </>
            ) : (
              <p className="text-[12px] text-muted">
                Este modelo no tiene clips emocionales: la emoción se expresa con la expresión base.{' '}
                {def.id === 'sofia-v2' && (
                  <button onClick={() => selectModel('sofia')} className="cursor-pointer text-primary-soft underline">
                    Cambiar a V3
                  </button>
                )}
              </p>
            )}
          </Panel>

          <Panel title="Expresión">
            <Chips
              label="Expresión"
              items={EXPRESSION_PRESETS.map((p) => ({ value: p.emotion, label: p.label }))}
              value={emotion}
              onChange={setEmotion}
            />
            <Field label="Intensidad emocional" value={intensity.toFixed(2)}>
              <Slider label="Intensidad emocional" min={0} max={1} step={0.05} value={intensity} onChange={setIntensity} />
            </Field>
            <Field label="Intensidad global de la expresión" value={studio.expressionIntensity.toFixed(2)}>
              <Slider
                label="Intensidad global de la expresión"
                min={0}
                max={1}
                step={0.05}
                value={studio.expressionIntensity}
                onChange={set('expressionIntensity')}
              />
            </Field>
            <details className="mt-2" data-testid="face-channels">
              <summary className="cursor-pointer text-[12px] text-muted">
                Control por zonas (cejas, párpados, mejillas, sonrisa, mandíbula)
              </summary>
              {Object.entries(FACE_CHANNELS).map(([zone, names]) => (
                <div key={zone} className="mt-2">
                  <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{zone}</p>
                  {names.map((n) => (
                    <div key={n} className="mt-1 flex items-center gap-2">
                      <span className="w-28 truncate font-mono text-[10.5px]">{n}</span>
                      <Slider
                        label={`Morph ${n}`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={studio.morphs[n] ?? 0}
                        onChange={(v) => setMorph(n, v)}
                        className="w-full"
                      />
                      {studio.morphs[n] !== undefined && (
                        <button
                          onClick={() => setMorph(n, null)}
                          aria-label={`Soltar ${n}`}
                          className="cursor-pointer text-[11px] text-muted"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </details>
          </Panel>

          <Panel title="Cámara">
            <Chips
              label="Encuadre"
              items={(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((k) => ({ value: k, label: CAMERA_PRESETS[k].label }))}
              value={studio.cameraPreset}
              onChange={set('cameraPreset')}
            />
            <Field label="Rotación de inspección" value={`${Math.round(studio.orbitYaw)}°`}>
              <Slider
                label="Rotación de inspección"
                min={-180}
                max={180}
                step={1}
                value={studio.orbitYaw}
                onChange={set('orbitYaw')}
              />
            </Field>
            <Field label="Elevación" value={`${Math.round(studio.orbitPitch)}°`}>
              <Slider
                label="Elevación de la cámara"
                min={-25}
                max={35}
                step={1}
                value={studio.orbitPitch}
                onChange={set('orbitPitch')}
              />
            </Field>
            <Field label="Zoom" value={`${studio.zoom.toFixed(2)}×`}>
              <Slider label="Zoom" min={0.4} max={2.5} step={0.05} value={studio.zoom} onChange={set('zoom')} />
            </Field>
          </Panel>

          <Panel title="Iluminación" testId="lighting-panel">
            <Chips
              label="Esquema de luz"
              items={(Object.keys(LIGHTING_PRESETS) as LightingPresetId[]).map((k) => ({
                value: k,
                label: LIGHTING_PRESETS[k].label,
              }))}
              value={studio.lighting}
              onChange={set('lighting')}
            />
            <Field label="Exposición" value={studio.exposure.toFixed(2)}>
              <Slider label="Exposición" min={0.3} max={2.5} step={0.05} value={studio.exposure} onChange={set('exposure')} />
            </Field>
            {(
              [
                ['keyLight', 'Luz principal'],
                ['fillLight', 'Luz de relleno'],
                ['rimLight', 'Contraluz'],
                ['ambientLight', 'Luz ambiental'],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label} value={`${studio[k].toFixed(2)}×`}>
                <Slider label={label} min={0} max={2} step={0.05} value={studio[k]} onChange={set(k)} />
              </Field>
            ))}
            <Toggle label="Sombras suaves" checked={studio.shadows} onChange={set('shadows')} hint="Desactivadas en Low" />
          </Panel>

          <Panel title="Escenario y vista">
            <Chips
              label="Escenario"
              items={(Object.keys(ENVIRONMENTS) as EnvironmentId[]).map((k) => ({ value: k, label: ENVIRONMENTS[k].label }))}
              value={studio.environment}
              onChange={set('environment')}
            />
            <label className="mt-2 flex items-center justify-between text-[12px]">
              Color de fondo
              <input
                type="color"
                value={studio.background === 'transparent' ? '#1b1726' : studio.background}
                onChange={(e) => setStudio({ background: e.target.value })}
                aria-label="Color de fondo"
                className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
            <Toggle label="Cuadrícula" checked={studio.grid} onChange={set('grid')} />
            <Toggle label="Modo wireframe" checked={studio.wireframe} onChange={set('wireframe')} />
            <Toggle label="Mostrar esqueleto" checked={studio.showSkeleton} onChange={set('showSkeleton')} />
          </Panel>

          <Panel title="Robustez (pruebas)">
            <Toggle label="Bajada automática de calidad" checked={studio.autoQuality} onChange={set('autoQuality')} />
            <Toggle label="Simular fallo de carga" checked={studio.simulateLoadError} onChange={set('simulateLoadError')} />
            <button
              onClick={() => setStudio({ loseContextNonce: studio.loseContextNonce + 1 })}
              className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
            >
              <Unplug className="size-3.5" aria-hidden /> Forzar pérdida de contexto WebGL
            </button>
          </Panel>
        </aside>

        {/* ───── Panel inferior: animación, labios y métricas ───── */}
        <section
          className="grid min-w-0 grid-cols-3 overflow-hidden border-t border-line bg-bg-2"
          aria-label="Animación y depuración"
        >
          <div className="overflow-y-auto border-r border-line p-3">
            <PanelTitle>Animación</PanelTitle>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Animación"
                value={clip}
                onChange={(e) => setClip(e.target.value)}
                className="h-8 min-w-0 flex-1 rounded-md bg-bg px-2 font-mono text-[11.5px] hairline"
              >
                <option value="">Elige un clip…</option>
                {t.clips
                  ?.filter((c) => !c.name.startsWith('emotion_'))
                  .map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <IconBtn
                label="Reproducir una vez"
                disabled={!clip}
                onClick={() => setStudio({ playClip: { name: clip, loop: false, nonce: Date.now() } })}
              >
                <Play className="size-3.5" />
              </IconBtn>
              <IconBtn
                label="Reproducir en bucle"
                disabled={!clip}
                onClick={() => setStudio({ playClip: { name: clip, loop: true, nonce: Date.now() } })}
              >
                <Repeat className="size-3.5" />
              </IconBtn>
              <IconBtn label="Detener clip" onClick={() => setStudio({ stopClipNonce: studio.stopClipNonce + 1 })}>
                <Square className="size-3.5" />
              </IconBtn>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <IconBtn label={studio.paused ? 'Reanudar' : 'Pausar'} onClick={() => setStudio({ paused: !studio.paused })}>
                {studio.paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              </IconBtn>
              <span className="text-[12px] text-muted">Velocidad {studio.speed.toFixed(2)}×</span>
              <Slider
                label="Velocidad de reproducción"
                min={0}
                max={2}
                step={0.05}
                value={studio.speed}
                onChange={set('speed')}
                className="flex-1"
              />
            </div>
            <Toggle label="Respiración" checked={studio.breathing} onChange={set('breathing')} />
            <Toggle label="Parpadeo automático" checked={studio.autoBlink} onChange={set('autoBlink')} />
            <button
              onClick={() => setStudio({ blinkNonce: studio.blinkNonce + 1 })}
              className="mt-1 cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
            >
              Parpadear ahora
            </button>
          </div>

          <div className="overflow-y-auto border-r border-line p-3">
            <PanelTitle>Labios (visemas)</PanelTitle>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Visemas">
              {VISEMES.map((v) => (
                <button
                  key={v}
                  aria-pressed={studio.manualViseme === v}
                  onClick={() => setStudio({ manualViseme: studio.manualViseme === v ? null : v })}
                  className={cx(
                    'cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10.5px]',
                    studio.manualViseme === v ? 'bg-surface-2 text-ink ring-1 ring-primary' : 'bg-bg text-muted hairline',
                  )}
                >
                  {v.replace('viseme_', '')}
                </button>
              ))}
            </div>
            <Field label="Articulación" value={studio.articulation.toFixed(2)}>
              <Slider
                label="Intensidad de articulación"
                min={0}
                max={1}
                step={0.05}
                value={studio.articulation}
                onChange={set('articulation')}
              />
            </Field>
            <textarea
              aria-label="Frase de prueba"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              rows={2}
              className="mt-2 w-full resize-none rounded-md bg-bg p-1.5 text-[12px] hairline"
            />
            <div className="mt-1 flex flex-wrap gap-1.5">
              <button onClick={speak} className="cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2">
                Hablar frase (texto)
              </button>
              <button
                onClick={() => setStudio({ timelineNonce: studio.timelineNonce + 1 })}
                className="cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
              >
                Secuencia temporizada
              </button>
              <button
                onClick={stopSpeech}
                className="cursor-pointer rounded-md bg-surface px-2 py-1 text-[12px] hover:bg-surface-2"
              >
                Cancelar
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">
              Aproximación desde el texto: no hay sincronización con audio en esta versión.
            </p>
          </div>

          <div className="overflow-y-auto p-3" data-testid="metrics-panel" tabIndex={0} role="region" aria-label="Métricas">
            <PanelTitle>Métricas</PanelTitle>
            <MetricGroup
              title="Medido en este dispositivo"
              rows={[
                ['FPS', t.renderer === 'three' ? String(t.fps ?? '—') : '—'],
                ['Tiempo por fotograma', t.renderer === 'three' ? `${t.frameMs ?? '—'} ms` : '—'],
                ['Draw calls', String(t.drawCalls ?? '—')],
                ['Triángulos renderizados', t.triangles?.toLocaleString('es-ES') ?? '—'],
                ['Geometrías activas', String(t.geometries ?? '—')],
                ['Texturas activas', String(t.textures ?? '—')],
              ]}
            />
            <MetricGroup
              title="Calculado del modelo"
              rows={[
                ['Tamaño del archivo', fmtBytes(t.modelBytes)],
                ['Triángulos del modelo', t.modelTriangles?.toLocaleString('es-ES') ?? '—'],
                [
                  'Huesos · morphs · clips',
                  `${t.bones?.length ?? '—'} · ${t.morphTargets?.length ?? '—'} · ${t.clips?.length ?? '—'}`,
                ],
              ]}
            />
            <MetricGroup
              title="Estimado (aproximación)"
              rows={[['Memoria GPU del modelo', t.estimatedGpuMb !== undefined ? `≈ ${t.estimatedGpuMb} MB` : '—']]}
            />
            <MetricGroup
              title="Estado del motor"
              rows={[
                ['Renderizador', t.renderer === 'three' ? '3D' : 'SVG'],
                ['Animación actual', t.activeClips?.join(', ') || '—'],
                ['Estado conversacional', t.state ?? '—'],
                ['Expresión activa', t.emotion ? `${t.emotion} · ${t.emotionIntensity ?? 0}` : '—'],
                ['Visema activo', t.viseme ? `${t.viseme} · ${t.visemeWeight ?? 0}` : '—'],
                [
                  'Calidad',
                  t.quality ? `${t.quality}${t.qualityDowngraded ? ' (bajada auto.)' : ''} · DPR ${t.dpr ?? '—'}` : '—',
                ],
                ['Mirada', t.gazeMode ?? '—'],
              ]}
            />
            <p className="mt-1 text-[10.5px] text-muted">
              Sin GPU (p. ej. pruebas automáticas) los FPS no son representativos del hardware real.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ───────────── Piezas de interfaz del Studio ───────────── */

function Panel({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="border-b border-line p-3" data-testid={testId}>
      <PanelTitle>{title}</PanelTitle>
      {children}
    </section>
  )
}

function PanelTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">{children}</h2>
}

function Field({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="mt-2">
      <p className="mb-1 flex justify-between text-[12px]">
        {label} <span className="font-mono text-muted">{value}</span>
      </p>
      {children}
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  hint?: string
}) {
  return (
    <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
      <span>
        {label}
        {hint && <span className="block text-[10.5px] text-muted">{hint}</span>}
      </span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  )
}

function Chips<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {items.map((i) => (
        <button
          key={i.value}
          role="radio"
          aria-checked={i.value === value}
          onClick={() => onChange(i.value)}
          className={cx(
            'cursor-pointer rounded-md px-2 py-1 text-[12px]',
            i.value === value ? 'bg-surface-2 text-ink ring-1 ring-primary' : 'bg-bg text-muted hairline hover:text-ink',
          )}
        >
          {i.label}
        </button>
      ))}
    </div>
  )
}

function ToolButton({
  children,
  icon,
  onClick,
  active,
}: {
  children: ReactNode
  icon: ReactNode
  onClick: () => void
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px]',
        active ? 'bg-surface-2 text-ink ring-1 ring-primary' : 'text-muted hover:bg-surface hover:text-ink',
      )}
    >
      <span aria-hidden>{icon}</span>
      {children}
    </button>
  )
}

function IconBtn({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md bg-surface hover:bg-surface-2 disabled:opacity-40"
    >
      {children}
    </button>
  )
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <p className="pointer-events-none absolute top-3 left-3 z-20 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white">
      {children}
    </p>
  )
}

function MetricGroup({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="mb-2">
      <p className="text-[10.5px] font-semibold tracking-wide text-primary-soft uppercase">{title}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 font-mono text-[11px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd data-metric={k}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
