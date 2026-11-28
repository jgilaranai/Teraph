import { beforeEach, describe, expect, it } from 'vitest'
import { useConversationStore, persistableConversations } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { countStoredUserConversations, deleteUserHistory, disableHistory, enableHistory, wipeAllData } from '@/stores/dataControl'
import { readPersisted, removeAllPersistedData } from '@/services/storage'
import { decidePersistence } from '@/config/privacy'
import { ASSISTANT_MAP } from '@/config/assistants'
import { getPlatform } from '@/platform'
import type { AssistantId } from '@/core/types'

/**
 * Simula una recarga: vuelve a leer del almacenamiento y sustituye el estado en memoria
 * por lo guardado (sin escribir antes, para no alterar lo que hay en disco).
 */
async function reload() {
  await useConversationStore.persist.rehydrate()
  return useConversationStore.getState().conversations
}

/** Crea una conversación real con un mensaje, como haría el motor. */
function talk(assistantId: AssistantId, text: string) {
  const { persistence } = decidePersistence(ASSISTANT_MAP[assistantId], useSettingsStore.getState().saveHistory)
  const id = useConversationStore.getState().create(assistantId, persistence)
  useConversationStore
    .getState()
    .addMessage(id, { id: `m_${id}`, role: 'user', content: text, createdAt: Date.now(), status: 'done' })
  return id
}

const persistedText = () => readPersisted('conversations') ?? ''

beforeEach(() => {
  useSettingsStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  removeAllPersistedData()
})

describe('Política de persistencia', () => {
  it('las conversaciones de ámbito sensible (Sofía, Adrián, Elena) son siempre temporales', () => {
    for (const id of ['sofia', 'adrian', 'elena'] as const) {
      expect(decidePersistence(ASSISTANT_MAP[id], true).persistence).toBe('temporary')
    }
    expect(decidePersistence(ASSISTANT_MAP.daniel, true).persistence).toBe('persistent')
  })

  it('un mensaje a Sofía nunca llega al almacenamiento', async () => {
    talk('sofia', 'TEXTO_SENSIBLE_PRUEBA me siento triste')
    expect(persistedText()).not.toContain('TEXTO_SENSIBLE_PRUEBA')
    const after = await reload()
    expect(after.some((c) => c.messages.some((m) => m.content.includes('TEXTO_SENSIBLE_PRUEBA')))).toBe(false)
  })

  it('una conversación con Daniel sí se guarda y sobrevive a la recarga', async () => {
    talk('daniel', 'PRESUPUESTO_PRUEBA')
    expect(persistedText()).toContain('PRESUPUESTO_PRUEBA')
    expect((await reload()).some((c) => c.origin === 'user')).toBe(true)
  })

  it('persistableConversations nunca deja salir temporales ni sensibles', () => {
    const now = Date.now()
    const base = { title: 't', messages: [], createdAt: now, updatedAt: now }
    const out = persistableConversations(
      [
        { ...base, id: 'a', assistantId: 'nora', origin: 'user', persistence: 'temporary' },
        { ...base, id: 'b', assistantId: 'elena', origin: 'user', persistence: 'persistent' },
        { ...base, id: 'c', assistantId: 'nora', origin: 'user', persistence: 'persistent' },
        { ...base, id: 'd', assistantId: 'sofia', origin: 'demo', persistence: 'persistent' },
      ],
      true,
    )
    expect(out.map((c) => c.id)).toEqual(['c', 'd'])
  })
})

describe('Desactivar el historial', () => {
  it('borra del disco inmediatamente las conversaciones guardadas', async () => {
    talk('nora', 'PLAN_SEMANAL_PRUEBA')
    expect(persistedText()).toContain('PLAN_SEMANAL_PRUEBA')
    expect(countStoredUserConversations()).toBe(1)

    disableHistory()

    expect(persistedText()).not.toContain('PLAN_SEMANAL_PRUEBA') // inmediato, sin recargar
    // Sigue visible durante la sesión, como temporal…
    expect(useConversationStore.getState().conversations.find((c) => c.origin === 'user')?.persistence).toBe('temporary')
    // …y no reaparece al recargar.
    expect((await reload()).some((c) => c.origin === 'user')).toBe(false)
  })

  it('con el historial desactivado, las conversaciones nuevas no se guardan', async () => {
    disableHistory()
    talk('daniel', 'NO_DEBE_GUARDARSE')
    expect(persistedText()).not.toContain('NO_DEBE_GUARDARSE')
    expect((await reload()).some((c) => c.origin === 'user')).toBe(false)
  })

  it('reactivar el historial no resucita conversaciones temporales', async () => {
    talk('nora', 'TEMPORAL_PRUEBA')
    disableHistory()
    enableHistory()
    expect(persistedText()).not.toContain('TEMPORAL_PRUEBA')
    talk('nora', 'NUEVA_GUARDADA')
    expect(persistedText()).toContain('NUEVA_GUARDADA')
    expect(persistedText()).not.toContain('TEMPORAL_PRUEBA')
  })

  it('conserva las conversaciones de demostración (ficticias)', async () => {
    disableHistory()
    expect((await reload()).filter((c) => c.origin === 'demo').length).toBeGreaterThan(0)
  })
})

describe('Borrado de datos', () => {
  it('«Borrar mis conversaciones» no deja rastro tras recargar y mantiene la demo', async () => {
    talk('daniel', 'BORRAR_PRUEBA')
    deleteUserHistory()
    expect(persistedText()).not.toContain('BORRAR_PRUEBA')
    const after = await reload()
    expect(after.some((c) => c.origin === 'user')).toBe(false)
    expect(after.some((c) => c.origin === 'demo')).toBe(true)
  })

  it('una conversación eliminada no reaparece al recargar', async () => {
    const id = talk('nora', 'ELIMINAR_UNA')
    useConversationStore.getState().remove(id)
    expect((await reload()).some((c) => c.id === id)).toBe(false)
  })

  it('«Eliminar todos los datos» vacía el almacenamiento de TERAPH', () => {
    talk('daniel', 'TODO_PRUEBA')
    useSettingsStore.getState().set('displayName', 'NOMBRE_PRUEBA')
    useMemoryStore.getState().clearAll()
    const removed = wipeAllData()
    expect(removed).toBeGreaterThan(0)
    const keys = getPlatform()
      .storage.keys()
      .filter((k) => k.startsWith('teraph:'))
    expect(keys).toEqual([])
    expect(useSettingsStore.getState().displayName).toBe('')
    expect(useConversationStore.getState().conversations.every((c) => c.origin === 'demo')).toBe(true)
  })
})

describe('Migración v1 → v2', () => {
  it('descarta conversaciones reales sensibles guardadas por versiones antiguas', async () => {
    const now = Date.now()
    const legacy = {
      version: 1,
      state: {
        conversations: [
          { id: 'old1', assistantId: 'elena', title: 'x', messages: [], createdAt: now, updatedAt: now },
          { id: 'old2', assistantId: 'nora', title: 'y', messages: [], createdAt: now, updatedAt: now },
          { id: 'old3', assistantId: 'sofia', title: 'z', messages: [], createdAt: now, updatedAt: now, demo: true },
        ],
      },
    }
    getPlatform().storage.setItem('teraph:conversations', JSON.stringify(legacy))
    const after = await reload()
    expect(after.map((c) => c.id).sort()).toEqual(['old2', 'old3'])
    expect(after.find((c) => c.id === 'old3')?.origin).toBe('demo')
  })
})
