import { useAvatarDebugStore } from './engineStore'

/**
 * Modo de depuración del avatar: visema activo, apertura de boca, estado, emoción,
 * animaciones activas y métricas de render. Los visemas son una APROXIMACIÓN a partir
 * del texto: no hay sincronización con audio en esta versión.
 */
export function AvatarDebugOverlay({ className = '' }: { className?: string }) {
  const t = useAvatarDebugStore((s) => s.telemetry)
  const rows: [string, string][] = [
    ['Renderizador', t.renderer === 'three' ? '3D (Three.js)' : 'SVG'],
    ...(t.fallbackReason ? ([['Motivo del SVG', t.fallbackReason]] as [string, string][]) : []),
    ['Estado', t.state ?? '—'],
    ['Emoción', t.emotion ? `${t.emotion} · ${t.emotionIntensity ?? 0}` : '—'],
    [
      'Capa emocional',
      t.emotionLayer?.active
        ? `${t.emotionLayer.active.clip} · ${t.emotionLayer.weight}`
        : t.emotionClips?.length
          ? 'neutral'
          : 'sin clips',
    ],
    ...(t.modelFallback ? ([['Respaldo de modelo', t.modelFallback]] as [string, string][]) : []),
    ['Visema', t.viseme ? `${t.viseme} · ${t.visemeWeight ?? 0}` : '—'],
    ['Boca (mouthOpen / jawOpen)', `${t.mouthOpen ?? 0} / ${t.jawOpen ?? 0}`],
    ['Animaciones', t.activeClips?.length ? t.activeClips.join(', ') : '—'],
    ['Movimiento', t.motion ?? '—'],
    ['Calidad', t.quality ? `${t.quality}${t.qualityDowngraded ? ' (bajada automática)' : ''} · DPR ${t.dpr ?? '—'}` : '—'],
    ['Rendimiento', t.renderer === 'three' ? `${t.fps ?? '—'} FPS · ${t.frameMs ?? '—'} ms` : '—'],
    ['GPU', t.renderer === 'three' ? `${t.drawCalls ?? '—'} draw calls · ${t.triangles ?? '—'} triángulos` : '—'],
    ['Pausado', t.paused ? 'sí (pestaña oculta)' : 'no'],
  ]
  return (
    <div
      className={`rounded-xl bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-white/90 backdrop-blur ${className}`}
      aria-label="Depuración del avatar"
      role="status"
    >
      <p className="mb-1.5 font-sans text-[10px] font-semibold tracking-[0.12em] text-white/60 uppercase">Depuración · avatar</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-white/55">{k}</dt>
            <dd className="truncate" data-debug={k}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 font-sans text-[10px] text-white/50">
        Labios: aproximación desde el texto, sin sincronización con audio.
      </p>
    </div>
  )
}
