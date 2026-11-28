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

export function clearAllTeraphData(keys: string[]) {
  keys.forEach((k) => getPlatform().storage.removeItem(STORAGE_PREFIX + k))
}
