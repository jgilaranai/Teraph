import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CharacterDraft, CustomCharacter } from '@/core/types'
import { persistStorage } from '@/services/storage'
import { MAX_CHARACTERS, normalizeCharacter, sanitizeName, validateName } from '@/features/characters/characterOptions'

/**
 * Personajes creados por el usuario. Se guardan SOLO en este dispositivo (adaptador de
 * plataforma) y se eliminan con «Eliminar todos los datos». No contienen conversaciones.
 */
interface CharacterState {
  characters: CustomCharacter[]
  /** Crea un personaje. Devuelve su id, o un error legible si no es válido o no caben más. */
  add: (draft: CharacterDraft) => { id: string } | { error: string }
  update: (id: string, draft: CharacterDraft) => { error: string } | null
  remove: (id: string) => void
  duplicate: (id: string) => string | null
  resetToInitial: () => void
}

const newId = () => `char_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const useCharacterStore = create<CharacterState>()(
  persist(
    (set, get) => ({
      characters: [],
      add: (draft) => {
        const error = validateName(draft.name)
        if (error) return { error }
        if (get().characters.length >= MAX_CHARACTERS) return { error: `Puedes crear hasta ${MAX_CHARACTERS} personajes.` }
        const now = Date.now()
        const c = normalizeCharacter({ ...draft, id: newId(), createdAt: now, updatedAt: now })
        if (!c) return { error: 'Los datos del personaje no son válidos.' }
        set((s) => ({ characters: [c, ...s.characters] }))
        return { id: c.id }
      },
      update: (id, draft) => {
        const error = validateName(draft.name)
        if (error) return { error }
        const prev = get().characters.find((c) => c.id === id)
        if (!prev) return { error: 'Ese personaje ya no existe.' }
        const c = normalizeCharacter({ ...draft, id, createdAt: prev.createdAt, updatedAt: Date.now() })
        if (!c) return { error: 'Los datos del personaje no son válidos.' }
        set((s) => ({ characters: s.characters.map((x) => (x.id === id ? c : x)) }))
        return null
      },
      remove: (id) => set((s) => ({ characters: s.characters.filter((c) => c.id !== id) })),
      duplicate: (id) => {
        const src = get().characters.find((c) => c.id === id)
        if (!src) return null
        const name = sanitizeName(`${src.name} copia`)
        const r = get().add({ ...src, name })
        return 'id' in r ? r.id : null
      },
      resetToInitial: () => set({ characters: [] }),
    }),
    {
      name: 'characters',
      storage: persistStorage,
      version: 1,
      // Lo leído del disco se valida: un dato corrupto se descarta en vez de romper la app.
      merge: (persisted, current) => {
        const raw = (persisted as { characters?: unknown } | undefined)?.characters
        const characters = Array.isArray(raw)
          ? raw
              .map(normalizeCharacter)
              .filter((c): c is CustomCharacter => !!c)
              .slice(0, MAX_CHARACTERS)
          : []
        return { ...current, characters }
      },
    },
  ),
)
