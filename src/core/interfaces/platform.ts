/**
 * Adaptadores de plataforma.
 * La web los implementa en src/platform/web. En el futuro, Capacitor (iOS/Android)
 * aportará implementaciones nativas con este mismo contrato.
 */

export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  /** Todas las claves guardadas (necesario para el borrado completo de datos). */
  keys(): string[]
}

export interface MicrophoneAdapter {
  isSupported(): boolean
  requestPermission(): Promise<'granted' | 'denied' | 'unsupported'>
}

export interface SpeechRecognitionResult {
  transcript: string
  simulated: boolean
}

export interface SpeechRecognitionAdapter {
  readonly simulated: boolean
  start(options: { lang: string; hint?: string; signal?: AbortSignal }): Promise<SpeechRecognitionResult>
}

export interface SpeechSynthesisOptions {
  lang: string
  rate: number
  pitch: number
  volume: number
}

export interface SpeechSynthesisAdapter {
  isSupported(): boolean
  speak(text: string, options: SpeechSynthesisOptions): void
  cancel(): void
}

export type AudioCue = 'send' | 'receive' | 'listen' | 'error'

export interface AudioAdapter {
  /** Sonidos de interfaz sutiles generados localmente (sin archivos externos). */
  playCue(cue: AudioCue, volume: number): void
}

export interface NotificationAdapter {
  isSupported(): boolean
  notify(title: string, body: string): Promise<boolean>
}

export interface PlatformServices {
  name: 'web' | 'capacitor-ios' | 'capacitor-android'
  storage: StorageAdapter
  microphone: MicrophoneAdapter
  speechRecognition: SpeechRecognitionAdapter
  speechSynthesis: SpeechSynthesisAdapter
  audio: AudioAdapter
  notifications: NotificationAdapter
}
