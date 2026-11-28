import type { AudioCue } from '@/core/interfaces/platform'
import type { VoiceConfig } from '@/core/types'
import { getPlatform } from '@/platform'
import { useSettingsStore } from '@/stores/settingsStore'

/** Fachada de audio: aplica las preferencias del usuario sobre los adaptadores. */
export const audioService = {
  cue(cue: AudioCue) {
    const { uiSounds, volume, muted } = useSettingsStore.getState()
    if (!uiSounds || muted) return
    getPlatform().audio.playCue(cue, volume)
  },
  speak(text: string, voice: VoiceConfig) {
    const { voiceEnabled, volume, muted, voiceRate } = useSettingsStore.getState()
    if (!voiceEnabled || muted || voice.provider === 'none') return
    getPlatform().speechSynthesis.speak(text, {
      lang: voice.lang,
      rate: voice.rate * voiceRate,
      pitch: voice.pitch,
      volume,
    })
  },
  stopSpeaking() {
    getPlatform().speechSynthesis.cancel()
  },
}
