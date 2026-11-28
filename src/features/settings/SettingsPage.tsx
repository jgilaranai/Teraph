import { useState, type ReactNode } from 'react'
import { Accessibility, Gauge, Info, Lock, Palette, Smile, User, Volume2 } from 'lucide-react'
import { APP_NAME, APP_VERSION, AI_DISCLAIMER } from '@/core/constants'
import { ASSISTANTS } from '@/config/assistants'
import { getPlatform } from '@/platform'
import { getAIProvider } from '@/services/ai'
import { audioService } from '@/services/audio'
import { useConversationStore } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { Button, Card, PageHeader, Segmented, Slider, Switch } from '@/components/ui'

export default function SettingsPage() {
  const s = useSettingsStore()
  const clearAll = useConversationStore((st) => st.clearAll)
  const restoreDemo = useConversationStore((st) => st.restoreDemo)
  const [cleared, setCleared] = useState(false)
  const platform = getPlatform()
  const provider = getAIProvider()
  const ttsSupported = platform.speechSynthesis.isSupported()

  return (
    <div className="mx-auto w-full max-w-[880px] px-6 py-8 lg:px-10 lg:py-10">
      <PageHeader eyebrow="Configuración" title="Preferencias" description="Ajusta TERAPH a tu manera. Todo se guarda solo en este navegador." />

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
            <Segmented label="Tema" value={s.theme} onChange={(v) => s.set('theme', v)} options={[{ value: 'dark', label: 'Noche' }, { value: 'light', label: 'Claro' }]} />
          </Field>
        </Section>

        <Section icon={<Volume2 />} title="Voz y sonido">
          <Field label="Leer respuestas en voz alta" hint={ttsSupported ? 'Usa la voz local de tu navegador (gratuita, sin servicios externos).' : 'Tu navegador no admite síntesis de voz.'}>
            <Switch label="Leer respuestas" checked={s.voiceEnabled} onChange={(v) => s.set('voiceEnabled', v)} />
          </Field>
          <Field label="Velocidad de la voz" hint={`${s.voiceRate.toFixed(2)}×`}>
            <Slider label="Velocidad de la voz" min={0.7} max={1.4} step={0.05} value={s.voiceRate} onChange={(v) => s.set('voiceRate', v)} className="w-56" />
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
                if (s.voiceEnabled) audioService.speak('Hola, soy un asistente de TERAPH. Así sonará mi voz.', ASSISTANTS[0]!.voice)
              }}
            >
              Probar sonido
            </Button>
          </div>
        </Section>

        <Section icon={<Gauge />} title="Calidad de animaciones">
          <Field label="Calidad" hint="Reduce la calidad en equipos más modestos.">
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
          <Field label="Reacciones emocionales" hint="El avatar reacciona con gestos discretos a lo que escribes, para mostrar que te está entendiendo. El análisis se hace en tu dispositivo.">
            <Switch label="Reacciones emocionales" checked={s.emotionalExpressions} onChange={(v) => s.set('emotionalExpressions', v)} />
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
          <Field label="Mostrar lo que percibe" hint="Una etiqueta discreta junto al estado (por ejemplo, «Empatía» o «Interés»).">
            <Switch label="Mostrar etiqueta de emoción" checked={s.showEmotionLabel} onChange={(v) => s.set('showEmotionLabel', v)} />
          </Field>
        </Section>

        <Section icon={<Accessibility />} title="Accesibilidad">
          <Field label="Reducir movimiento" hint="Desactiva animaciones continuas. También se respeta la preferencia del sistema.">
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

        <Section icon={<Lock />} title="Privacidad">
          <Field label="Guardar historial en este dispositivo" hint="Las conversaciones se guardan localmente en tu navegador.">
            <Switch label="Guardar historial" checked={s.saveHistory} onChange={(v) => s.set('saveHistory', v)} />
          </Field>
          <Field label="Borrar historial" hint={cleared ? 'Historial eliminado.' : 'Elimina todas las conversaciones de este dispositivo.'}>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => { restoreDemo(); setCleared(false) }}>
                Restaurar demo
              </Button>
              <Button size="sm" variant="danger" onClick={() => { clearAll(); setCleared(true) }}>
                Borrar historial
              </Button>
            </div>
          </Field>
          <Field label="Modo de demostración" hint="Todas las respuestas son simuladas. La IA real llegará en una fase posterior, con tu autorización.">
            <Switch label="Modo de demostración" checked={s.demoMode} onChange={(v) => s.set('demoMode', v)} />
          </Field>
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={s.reset}>
              Restablecer preferencias
            </Button>
          </div>
        </Section>

        <Section icon={<Info />} title={`Sobre ${APP_NAME}`}>
          <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Versión</dt>
            <dd>Desktop {APP_VERSION}</dd>
            <dt className="text-muted">Proveedor de IA</dt>
            <dd>{provider.label} {provider.simulated && '(simulado, sin coste)'}</dd>
            <dt className="text-muted">Plataforma</dt>
            <dd>{platform.name}</dd>
            <dt className="text-muted">Avatares</dt>
            <dd>Renderizador SVG local · preparado para 3D</dd>
          </dl>
          <p className="mt-4 text-sm text-muted">{AI_DISCLAIMER} Ningún contenido de TERAPH constituye asesoramiento médico, jurídico, financiero ni psicológico.</p>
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
