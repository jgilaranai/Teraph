import type {
  AudioAdapter,
  MicrophoneAdapter,
  NotificationAdapter,
  PlatformServices,
  SpeechRecognitionAdapter,
  SpeechSynthesisAdapter,
  StorageAdapter,
} from '@/core/interfaces/platform'

/* ───────────── Almacenamiento ───────────── */
function createWebStorage(): StorageAdapter {
  const memory = new Map<string, string>()
  const ls = (() => {
    try {
      const k = '__teraph_probe__'
      window.localStorage.setItem(k, k)
      window.localStorage.removeItem(k)
      return window.localStorage
    } catch {
      return null
    }
  })()
  return {
    getItem: (key) => {
      try {
        return ls ? ls.getItem(key) : (memory.get(key) ?? null)
      } catch {
        return memory.get(key) ?? null
      }
    },
    setItem: (key, value) => {
      try {
        if (ls) ls.setItem(key, value)
        else memory.set(key, value)
      } catch {
        memory.set(key, value)
      }
    },
    removeItem: (key) => {
      try {
        ls?.removeItem(key)
      } catch {
        /* sin acceso */
      }
      memory.delete(key)
    },
    keys: () => {
      const out = new Set(memory.keys())
      try {
        if (ls)
          for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i)
            if (k) out.add(k)
          }
      } catch {
        /* sin acceso */
      }
      return [...out]
    },
  }
}

/* ───────────── Micrófono ───────────── */
const webMicrophone: MicrophoneAdapter = {
  isSupported: () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  async requestPermission() {
    if (!webMicrophone.isSupported()) return 'unsupported'
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((t) => t.stop())
      return 'granted'
    } catch {
      return 'denied'
    }
  },
}

/* ───────────── Reconocimiento de voz (simulado en fase 01) ───────────── */
/**
 * En la fase 01 NO se captura audio: se simula una escucha de unos segundos y se
 * devuelve una frase de ejemplo. Así se prueba el estado Listening sin enviar
 * voz a ningún servicio externo. Fase futura: Web Speech API / Realtime API.
 */
const simulatedRecognition: SpeechRecognitionAdapter = {
  simulated: true,
  start({ hint, signal }) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => resolve({ transcript: hint ?? 'Hola', simulated: true }), 2600)
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(t)
          reject(new DOMException('Aborted', 'AbortError'))
        },
        { once: true },
      )
    })
  },
}

/* ───────────── Síntesis de voz (local, gratuita) ───────────── */
const webSpeechSynthesis: SpeechSynthesisAdapter = {
  isSupported: () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  speak(text, { lang, rate, pitch, volume }) {
    if (!webSpeechSynthesis.isSupported()) return
    const synth = window.speechSynthesis
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang
    u.rate = rate
    u.pitch = pitch
    u.volume = volume
    const voice = synth.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)) && v.localService)
    if (voice) u.voice = voice
    synth.speak(u)
  },
  cancel() {
    if (webSpeechSynthesis.isSupported()) window.speechSynthesis.cancel()
  },
}

/* ───────────── Sonidos de interfaz (Web Audio, sin archivos) ───────────── */
function createWebAudio(): AudioAdapter {
  let ctx: AudioContext | null = null
  const tones = { send: [660, 880], receive: [520, 660], listen: [440, 660], error: [330, 247] } as const
  return {
    playCue(cue, volume) {
      if (volume <= 0 || typeof window === 'undefined' || !('AudioContext' in window)) return
      try {
        ctx ??= new AudioContext()
        const now = ctx.currentTime
        tones[cue].forEach((freq, i) => {
          const osc = ctx!.createOscillator()
          const gain = ctx!.createGain()
          osc.type = 'sine'
          osc.frequency.value = freq
          const start = now + i * 0.07
          gain.gain.setValueAtTime(0, start)
          gain.gain.linearRampToValueAtTime(0.05 * volume, start + 0.015)
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)
          osc.connect(gain).connect(ctx!.destination)
          osc.start(start)
          osc.stop(start + 0.25)
        })
      } catch {
        /* el audio es opcional */
      }
    },
  }
}

/* ───────────── Notificaciones ───────────── */
const webNotifications: NotificationAdapter = {
  isSupported: () => typeof window !== 'undefined' && 'Notification' in window,
  async notify(title, body) {
    if (!webNotifications.isSupported()) return false
    const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (perm !== 'granted') return false
    new Notification(title, { body, icon: '/teraph.svg' })
    return true
  },
}

export function createWebPlatform(): PlatformServices {
  return {
    name: 'web',
    storage: createWebStorage(),
    microphone: webMicrophone,
    speechRecognition: simulatedRecognition,
    speechSynthesis: webSpeechSynthesis,
    audio: createWebAudio(),
    notifications: webNotifications,
  }
}
