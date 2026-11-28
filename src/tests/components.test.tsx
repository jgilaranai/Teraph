// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ConfirmHost } from '@/components/ConfirmHost'
import { confirmAction } from '@/stores/confirmStore'
import SettingsPage from '@/features/settings/SettingsPage'
import HistoryPage from '@/features/conversations/HistoryPage'
import { AssistantCard } from '@/features/assistants/AssistantCard'
import { ASSISTANT_MAP } from '@/config/assistants'
import { useConversationStore } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { readPersisted, removeAllPersistedData } from '@/services/storage'

beforeEach(() => {
  useSettingsStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  removeAllPersistedData()
})

describe('ConfirmHost', () => {
  it('es un alertdialog con el foco en «Cancelar» y resuelve true al confirmar', async () => {
    render(<ConfirmHost />)
    let result: Promise<boolean>
    act(() => {
      result = confirmAction({ title: 'Borrar algo', description: 'Seguro', confirmLabel: 'Borrar', tone: 'danger' })
    })
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar algo' })
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus())
    fireEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }))
    await expect(result!).resolves.toBe(true)
  })

  it('Esc cancela (resuelve false)', async () => {
    render(<ConfirmHost />)
    let result: Promise<boolean>
    act(() => {
      result = confirmAction({ title: 'Otra acción', description: 'x', confirmLabel: 'Sí' })
    })
    await screen.findByRole('alertdialog')
    fireEvent.keyDown(window, { key: 'Escape' })
    await expect(result!).resolves.toBe(false)
  })
})

describe('Configuración · historial', () => {
  const renderSettings = () =>
    render(
      <MemoryRouter>
        <SettingsPage />
        <ConfirmHost />
      </MemoryRouter>,
    )

  it('desactivar el historial pide confirmación y borra lo guardado', async () => {
    const id = useConversationStore.getState().create('nora', 'persistent')
    useConversationStore.getState().addMessage(id, { id: 'm1', role: 'user', content: 'DATO_GUARDADO', createdAt: Date.now() })
    expect(readPersisted('conversations')).toContain('DATO_GUARDADO')

    renderSettings()
    fireEvent.click(screen.getByRole('switch', { name: 'Guardar historial' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Desactivar el historial' })
    expect(dialog).toHaveTextContent('1 conversación guardada')
    // Aún no se ha borrado nada: falta la confirmación.
    expect(readPersisted('conversations')).toContain('DATO_GUARDADO')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Borrar y desactivar' }))
    await waitFor(() => expect(useSettingsStore.getState().saveHistory).toBe(false))
    expect(readPersisted('conversations')).not.toContain('DATO_GUARDADO')
  })

  it('cancelar la confirmación no cambia nada', async () => {
    renderSettings()
    fireEvent.click(screen.getByRole('switch', { name: 'Guardar historial' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(useSettingsStore.getState().saveHistory).toBe(true)
  })

  it('el modo demostración es informativo y no se puede desactivar', () => {
    renderSettings()
    expect(screen.queryByRole('switch', { name: /demostraci/i })).toBeNull()
    expect(screen.getAllByText('SIMULADO').length).toBeGreaterThanOrEqual(3)
  })
})

describe('Tarjeta de especialista · teclado', () => {
  it('expone enlaces reales al perfil y a la sala', () => {
    render(
      <MemoryRouter>
        <AssistantCard assistant={ASSISTANT_MAP.sofia} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /Sofía, Apoyo emocional\. Ver perfil/ })).toHaveAttribute(
      'href',
      '/especialistas/sofia',
    )
    expect(screen.getByRole('link', { name: 'Hablar con Sofía' })).toHaveAttribute('href', '/sala/sofia')
  })
})

describe('Historial', () => {
  it('eliminar una conversación pide confirmación', async () => {
    render(
      <MemoryRouter>
        <HistoryPage />
        <ConfirmHost />
      </MemoryRouter>,
    )
    const before = useConversationStore.getState().conversations.length
    const first = useConversationStore.getState().conversations[0]!
    fireEvent.click(screen.getAllByRole('button', { name: new RegExp(`Eliminar conversación: ${first.title}`) })[0]!)
    const dialog = await screen.findByRole('alertdialog', { name: 'Eliminar conversación' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(useConversationStore.getState().conversations.length).toBe(before - 1))
  })
})
