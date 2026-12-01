import { useState, type ReactNode } from 'react'
import { Accessibility, FlaskConical, Gauge, Info, Lock, Palette, Smile, User, Volume2 } from 'lucide-react'
import { APP_NAME, APP_VERSION, AI_DISCLAIMER } from '@/core/constants'
import { ASSISTANTS } from '@/config/assistants'
import { getPlatform } from '@/platform'
import { getAIProvider } from '@/services/ai'
import { audioService } from '@/services/audio'
import { useConversationStore } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { confirmAction } from '@/stores/confirmStore'
import { countStoredUserConversations, deleteUserHistory, disableHistory, enableHistory, wipeAllData } from '@/stores/dataControl'
import { Button, Card, PageHeader, Segmented, Slider, Switch } from '@/components/ui'

/** Qué es simulado y qué es real en esta versión (se muestra al usuario). */
const SIMULATED_FEATURES = [
  { label: 'Respuestas de los asistentes', detail: 'Texto predefinido de demostración (MockAIProvider).', simulated: true },
  { label: 'Micrófono', detail: 'No graba audio: envía una pregunta de ejemplo.', simulated: true },
  { label: 'Memoria', detail: 'Solo datos ficticios de ejemplo.', simulated: true },
  { label: 'Reacciones emocionales', detail: 'Análisis local por palabras clave. No es un diagnóstico.', simulated: true },
  { label: 'Voz', detail: 'Síntesis local del navegador (opcional).', simulated: false },
  { label: 'Historial', detail: 'Se guarda de verdad en este navegador (según tu configuración).', simulated: false },
] as const

export default function SettingsPage() {
  const s = useSettingsStore()
  const restoreDemo = useConversationStore((st) => st.restoreDemo)
  const removeDemo = useConversationStore((st) => st.removeDemo)
  const [notice, setNotice] = useState<string | null>(null)

  const onToggleHistory = async (next: boolean) => {
    if (next) {
      enableHistory()
      setNotice('Historial activado para las conversaciones nuevas.')
      return
    }
    const stored = countStoredUserConversations()
    const ok = await confirmAction({
      title: 'Desactivar el historial',
      description:
        stored > 0
          ? `Se borrarán ahora de este dispositivo ${stored} ${stored === 1 ? 'conversación guardada' : 'conversaciones guardadas'}. Seguirán visibles hasta que recargues TERAPH y después desaparecerán. Las conversaciones nuevas no se guardarán.`
          : 'Las conversaciones nuevas no se guardarán en este dispositivo y desaparecerán al recargar TERAPH.',
      confirmLabel: stored > 0 ? 'Borrar y desactivar' : 'Desactivar',
      tone: 'danger',
    })
    if (!ok) return
    disableHistory()
    setNotice('Historial desactivado. Los datos guardados se han eliminado del dispositivo.')
  }

  const onDeleteHistory = async () => {
    const ok = await confirmAction({
      title: 'Borrar tus conversaciones',
      description: 'Se eliminarán todas tus conversaciones de este dispositivo. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar conversaciones',
      tone: 'danger',
    })
    if (!ok) return
    deleteUserHistory()
    setNotice('Tus conversaciones se han eliminado.')
  }

  const onRemoveDemo = async () => {
    const ok = await confirmAction({
      title: 'Quitar la demostración',
      description: 'Se ocultarán las conversaciones ficticias de ejemplo. Puedes restaurarlas cuando quieras.',
      confirmLabel: 'Quitar',
    })
    if (ok) removeDemo()
  }

  const onWipeAll = async () => {
    const ok = await confirmAction({
      title: 'Eliminar todos los datos',
      description:
        'Se borrarán de este dispositivo tu historial, la memoria y todas tus preferencias. TERAPH volverá a su estado inicial. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar todo',
      tone: 'danger',
    })
    if (!ok) return
    wipeAllData()
    window.location.assign('/')
  }

  const onResetPrefs = async () => {
    const ok = await confirmAction({
      title: 'Restablecer preferencias',
      description:
        'Tema, voz, accesibilidad y el resto de ajustes volverán a sus valores por defecto. Tus conversaciones no se tocan.',
      confirmLabel: 'Restablecer',
    })
    if (ok) s.reset()
  }

  const platform = getPlatform()
  const provider = getAIProvider()
  const ttsSupported = platform.speechSynthesis.isSupported()

  return (
    <div className="mx-auto w-full max-w-[880px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Configuración"
        title="Preferencias"
        description="Ajusta TERAPH a tu manera. Todo se guarda solo en este navegador."
      />

      <div className="flex flex-col gap-5">
        <Section icon={<User />} title="Perfil">
          <Field label="Nombre para mostrar" hint="Se usa para saludarte. Opcional.">
            <input
              value={s.displayName}
              onChange={(e) => s.set('displayName', e.target.value.slice(0, 32))}
              placeholder="Invitado"
              className="h-10 w-56 rounded-xl bg-bg px-3 text-sm hairline placeholder:text-faint focus:outline-none"
            />
          </Field>
        </Section>

        <Section icon={<Palette />} title="Tema visual">
          <Field label="Tema" hint="El tema oscuro es la experiencia principal de TERAPH.">
            <Segmented
              label="Tema"
              value={s.theme}
              onChange={(v) => s.set('theme', v)}
              options={[
                { value: 'dark', label: 'Noche' },
                { value: 'light', label: 'Claro' },
              ]}
            />
          </Field>
        </Section>

        <Section icon={<Volume2 />} title="Voz y sonido">
          <Field
            label="Leer respuestas en voz alta"
            hint={
              ttsSupported
                ? 'Usa la voz local de tu navegador (gratuita, sin servicios externos).'
                : 'Tu navegador no admite síntesis de voz.'
            }
          >
            <Switch label="Leer respuestas" checked={s.voiceEnabled} onChange={(v) => s.set('voiceEnabled', v)} />
          </Field>
          <Field label="Velocidad de la voz" hint={`${s.voiceRate.toFixed(2)}×`}>
            <Slider
              label="Velocidad de la voz"
              min={0.7}
              max={1.4}
              step={0.05}
              value={s.voiceRate}
              onChange={(v) => s.set('voiceRate', v)}
              className="w-56"
            />
          </Field>
          <Field label="Volumen" hint={`${Math.round(s.volume * 100)} %`}>
            <Slider label="Volumen" value={s.volume} onChange={(v) => s.set('volume', v)} className="w-56" />
          </Field>
          <Field label="Sonidos de interfaz" hint="Pequeños tonos al enviar y recibir mensajes.">
            <Switch label="Sonidos de interfaz" checked={s.uiSounds} onChange={(v) => s.set('uiSounds', v)} />
          </Field>
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                audioService.cue('receive')
                if (s.voiceEnabled)
                  audioService.speak('Hola, soy un asistente de TERAPH. Así sonará mi voz.', ASSISTANTS[0]!.voice)
              }}
            >
              Probar sonido
            </Button>
          </div>
        </Section>

        <Section icon={<Gauge />} title="Avatares y animaciones">
          <Field
            label="Tipo de avatar"
            hint="Automático usa el 3D experimental de Sofía solo si tu equipo lo soporta bien (modelo provisional). Se renderiza en tu dispositivo; si algo falla, se usa el avatar 2D."
          >
            <Segmented
              label="Tipo de avatar"
              value={s.avatarRenderer}
              onChange={(v) => s.set('avatarRenderer', v)}
              options={[
                { value: 'auto', label: 'Automático' },
                { value: 'three', label: '3D' },
                { value: 'svg', label: '2D' },
              ]}
            />
          </Field>
          <Field
            label="Escenario 3D (experimental)"
            hint="Muestra la consulta 3D de Sofía en lugar del fondo 2D. Consume más recursos."
          >
            <Switch label="Escenario 3D" checked={s.avatarScene3D} onChange={(v) => s.set('avatarScene3D', v)} />
          </Field>
          <Field
            label="Calidad"
            hint="Reduce la calidad en equipos más modestos. En 3D, baja sola si el rendimiento es insuficiente."
          >
            <Segmented
              label="Calidad de animaciones"
              value={s.animationQuality}
              onChange={(v) => s.set('animationQuality', v)}
              options={[
                { value: 'high', label: 'Alta' },
                { value: 'medium', label: 'Media' },
                { value: 'low', label: 'Baja' },
              ]}
            />
          </Field>
        </Section>

        <Section icon={<Smile />} title="Expresiones emocionales">
          <Field
            label="Reacciones emocionales"
            hint="El avatar reacciona con gestos discretos a lo que escribes. Es un análisis local y aproximado por palabras clave: no es una herramienta de diagnóstico psicológico."
          >
            <Switch
              label="Reacciones emocionales"
              checked={s.emotionalExpressions}
              onChange={(v) => s.set('emotionalExpressions', v)}
            />
          </Field>
          <Field label="Intensidad" hint="Cada especialista además tiene su propia expresividad según su personalidad.">
            <Segmented
              label="Intensidad de las emociones"
              value={s.emotionStrength}
              onChange={(v) => s.set('emotionStrength', v)}
              options={[
                { value: 'subtle', label: 'Sutil' },
                { value: 'normal', label: 'Normal' },
              ]}
            />
          </Field>
          <Field
            label="Mostrar lo que percibe"
            hint="Una etiqueta discreta junto al estado (por ejemplo, «Empatía» o «Interés»)."
          >
            <Switch
              label="Mostrar etiqueta de emoción"
              checked={s.showEmotionLabel}
              onChange={(v) => s.set('showEmotionLabel', v)}
            />
          </Field>
        </Section>

        <Section icon={<Accessibility />} title="Accesibilidad">
          <Field
            label="Reducir movimiento"
            hint="Desactiva animaciones continuas. También se respeta la preferencia del sistema."
          >
            <Switch label="Reducir movimiento" checked={s.reduceMotion} onChange={(v) => s.set('reduceMotion', v)} />
          </Field>
          <Field label="Alto contraste" hint="Aumenta el contraste del texto secundario y los bordes.">
            <Switch label="Alto contraste" checked={s.highContrast} onChange={(v) => s.set('highContrast', v)} />
          </Field>
          <Field label="Subtítulos en la sala" hint="Muestra lo que dice el asistente sobre el escenario.">
            <Switch label="Subtítulos" checked={s.subtitles} onChange={(v) => s.set('subtitles', v)} />
          </Field>
          <Field label="Tamaño del texto" hint={`${Math.round(s.fontScale * 100)} %`}>
            <Segmented
              label="Tamaño del texto"
              value={String(s.fontScale) as '0.9' | '1' | '1.1' | '1.2'}
              onChange={(v) => s.set('fontScale', Number(v))}
              options={[
                { value: '0.9', label: 'A−' },
                { value: '1', label: 'A' },
                { value: '1.1', label: 'A+' },
                { value: '1.2', label: 'A++' },
              ]}
            />
          </Field>
        </Section>

        <Section icon={<Lock />} title="Privacidad y datos">
          <p className="-mt-1 rounded-xl bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-muted hairline">
            Todo se guarda solo en este navegador. Por privacidad, en esta versión{' '}
            <strong className="font-medium text-ink">las conversaciones con Sofía, Adrián y Elena nunca se guardan</strong>{' '}
            (ámbitos psicológico, jurídico y sanitario): son temporales y desaparecen al recargar.
          </p>
          <Field
            label="Guardar historial en este dispositivo"
            hint={
              s.saveHistory
                ? 'Se guardan las conversaciones con Héctor, Daniel y Nora.'
                : 'Desactivado: ninguna conversación nueva se guarda.'
            }
          >
            <Switch label="Guardar historial" checked={s.saveHistory} onChange={onToggleHistory} />
          </Field>
          <Field
            label="Borrar mis conversaciones"
            hint="Elimina tus conversaciones de la memoria y del dispositivo. Las de demostración se mantienen."
          >
            <Button size="sm" variant="danger" onClick={onDeleteHistory}>
              Borrar conversaciones
            </Button>
          </Field>
          <Field label="Conversaciones de demostración" hint="Datos ficticios para probar TERAPH.">
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={restoreDemo}>
                Restaurar
              </Button>
              <Button size="sm" variant="ghost" onClick={onRemoveDemo}>
                Quitar
              </Button>
            </div>
          </Field>
          <Field
            label="Eliminar todos los datos"
            hint="Borra del dispositivo historial, memoria y preferencias. TERAPH volverá a su estado inicial."
          >
            <Button size="sm" variant="danger" onClick={onWipeAll}>
              Eliminar todo
            </Button>
          </Field>
          {notice && (
            <p role="status" className="rounded-lg bg-success/10 px-3 py-2 text-xs text-success">
              {notice}
            </p>
          )}
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={onResetPrefs}>
              Restablecer preferencias
            </Button>
          </div>
        </Section>

        <Section icon={<FlaskConical />} title="Modo demostración">
          <p className="-mt-1 text-sm text-muted">
            TERAPH funciona en <strong className="font-medium text-ink">modo demostración</strong> y no se puede desactivar:
            todavía no existe una conexión con inteligencia artificial real. Se activará en una fase posterior, solo con tu
            autorización.
          </p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {SIMULATED_FEATURES.map((f) => (
              <li key={f.label} className="flex items-start gap-2.5 rounded-xl bg-white/[0.03] px-3 py-2.5 hairline">
                <span
                  className={
                    f.simulated
                      ? 'mt-0.5 rounded-full bg-warning/12 px-1.5 py-0.5 text-[10px] font-semibold text-warning'
                      : 'mt-0.5 rounded-full bg-success/12 px-1.5 py-0.5 text-[10px] font-semibold text-success'
                  }
                >
                  {f.simulated ? 'SIMULADO' : 'REAL'}
                </span>
                <span>
                  <span className="block font-medium">{f.label}</span>
                  <span className="block text-xs text-muted">{f.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section icon={<Info />} title={`Sobre ${APP_NAME}`}>
          <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Versión</dt>
            <dd>Desktop {APP_VERSION}</dd>
            <dt className="text-muted">Proveedor de IA</dt>
            <dd>
              {provider.label} {provider.simulated && '(simulado, sin coste)'}
            </dd>
            <dt className="text-muted">Plataforma</dt>
            <dd>{platform.name}</dd>
            <dt className="text-muted">Avatares</dt>
            <dd>Renderizador SVG local · preparado para 3D</dd>
          </dl>
          <p className="mt-4 text-sm text-muted">
            {AI_DISCLAIMER} Ningún contenido de TERAPH constituye asesoramiento médico, jurídico, financiero ni psicológico.
          </p>
        </Section>
      </div>
    </div>
  )
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="p-6">
      <h2 className="mb-5 flex items-center gap-2.5 text-[15px] font-semibold [&_svg]:size-4 [&_svg]:text-primary-soft">
        {icon}
        {title}
      </h2>
      <div className="flex flex-col gap-5">{children}</div>
    </Card>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  )
}
