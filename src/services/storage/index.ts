import { createJSONStorage, type StateStorage } from 'zustand/middleware'
import { STORAGE_PREFIX } from '@/core/constants'
import { getPlatform } from '@/platform'

/** Almacenamiento de estado persistente a través del adaptador de plataforma. */
const platformStateStorage: StateStorage = {
  getItem: (name) => getPlatform().storage.getItem(STORAGE_PREFIX + name),
  setItem: (name, value) => getPlatform().storage.setItem(STORAGE_PREFIX + name, value),
  removeItem: (name) => getPlatform().storage.removeItem(STORAGE_PREFIX + name),
}

export const persistStorage = createJSONStorage(() => platformStateStorage)

/** Claves persistidas por TERAPH (sin prefijo). */
export const STORE_KEYS = {
  settings: 'settings',
  ui: 'ui',
  conversations: 'conversations',
  memory: 'memory',
  characters: 'characters',
} as const

/** Lee el valor crudo persistido de un store (útil para verificaciones y tests). */
export function readPersisted(name: string): string | null {
  return getPlatform().storage.getItem(STORAGE_PREFIX + name)
}

/**
 * Borra del dispositivo TODOS los datos de TERAPH (cualquier clave con el prefijo).
 * Los stores en memoria deben reiniciarse después (ver `wipeAllData` en stores/dataControl).
 */
export function removeAllPersistedData(): number {
  const storage = getPlatform().storage
  const keys = storage.keys().filter((k) => k.startsWith(STORAGE_PREFIX))
  keys.forEach((k) => storage.removeItem(k))
  return keys.length
}
