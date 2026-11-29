// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import CharacterStudioPage from '@/features/characters/CharacterStudioPage'
import {
  characterToAssistant,
  defaultDraft,
  MAX_CHARACTERS,
  normalizeCharacter,
  randomizeAppearance,
  sanitizeName,
  validateName,
} from '@/features/characters/characterOptions'
import { useCharacterStore } from '@/stores/characterStore'
import { wipeAllData } from '@/stores/dataControl'
import { readPersisted, removeAllPersistedData } from '@/services/storage'
import { ASSISTANT_MAP } from '@/config/assistants'
import { ConfirmHost } from '@/components/ConfirmHost'

const draft = (name: string, baseId: Parameters<typeof defaultDraft>[0] = 'nora') => ({ ...defaultDraft(baseId), name })

beforeEach(() => {
  useCharacterStore.getState().resetToInitial()
  removeAllPersistedData()
})

describe('Reglas de nombre', () => {
  it('acepta nombres normales, con tildes, guiones y apóstrofos', () => {
    for (const n of ['Lía', 'Marco', 'Ana-Belén', "O'Neill", 'José María']) expect(validateName(n)).toBeNull()
  })
  it('rechaza vacíos, demasiado cortos y con símbolos', () => {
    expect(validateName('   ')).toMatch(/nombre/)
    expect(validateName('A')).toMatch(/2 caracteres/)
    expect(validateName('R2D2')).toMatch(/letras/)
  })
  it('no permite títulos profesionales ni de autoridad (los personajes son IA)', () => {
    for (const n of ['Doctora Ana', 'Dr. Luis', 'Abogado Pérez', 'Policía Max', 'Psicóloga Eva', 'agente Ruiz'])
      expect(validateName(n)).toMatch(/profesión titulada/)
    expect(validateName('Doctorado')).toBeNull() // solo palabras completas
  })
  it('sanitizeName limpia marcado, espacios y longitud', () => {
    expect(sanitizeName('  <b>Lía</b>   Sol ')).toBe('bLíab Sol')
    expect(sanitizeName('x'.repeat(40))).toHaveLength(24)
  })
})

describe('characterToAssistant', () => {
  it('hereda protocolo, límites y privacidad del rol base; cambia nombre y aspecto', () => {
    const d = { ...draft('Iris', 'sofia'), color: '#43C59E' }
    const a = characterToAssistant(d)
    const base = ASSISTANT_MAP.sofia
    expect(a.id).toBe('sofia')
    expect(a.sensitiveDomain).toBe(true)
    expect(a.protocol).toEqual(base.protocol)
    expect(a.name).toBe('Iris')
    expect(a.welcomeMessage).toContain('soy Iris')
    expect(a.welcomeMessage).toContain('inteligencia artificial')
    expect(a.avatar.model).toBeUndefined() // sin 3D: nunca carga el modelo provisional de Sofía
    expect(a.color).toBe('#43C59E')
  })
  it('acota la expresividad a 0,3–1', () => {
    expect(characterToAssistant({ ...draft('Iris'), expressiveness: 5 }).expressiveness).toBe(1)
    expect(characterToAssistant({ ...draft('Iris'), expressiveness: 0 }).expressiveness).toBe(0.3)
  })
})

describe('randomizeAppearance', () => {
  it('es determinista con la misma semilla y mantiene nombre y rol', () => {
    const seq = () => {
      let i = 0
      return () => ((i++ * 0.37) % 1) as number
    }
    const a = randomizeAppearance(draft('Lía', 'daniel'), seq())
    const b = randomizeAppearance(draft('Lía', 'daniel'), seq())
    expect(a).toEqual(b)
    expect(a.name).toBe('Lía')
    expect(a.baseId).toBe('daniel')
    expect(a.personality).toHaveLength(3)
    expect(normalizeCharacter({ ...a, id: 'x', createdAt: 1, updatedAt: 1 })).not.toBeNull()
  })
})

describe('normalizeCharacter (datos del disco)', () => {
  it('descarta datos corruptos o manipulados', () => {
    const ok = { ...draft('Lía'), id: 'c1', createdAt: 1, updatedAt: 1 }
    expect(normalizeCharacter(ok)).not.toBeNull()
    expect(normalizeCharacter(null)).toBeNull()
    expect(normalizeCharacter({ ...ok, baseId: 'hacker' })).toBeNull()
    expect(normalizeCharacter({ ...ok, color: 'red;background:url(x)' })).toBeNull()
    expect(normalizeCharacter({ ...ok, appearance: { ...ok.appearance, hairStyle: 'mohawk' } })).toBeNull()
    expect(normalizeCharacter({ ...ok, name: 'Doctora X' })).toBeNull()
    expect(normalizeCharacter({ ...ok, personality: ['Calma', '<script>', 'Humor'] })!.personality).toEqual(['Calma', 'Humor'])
  })
})

describe('characterStore', () => {
  it('crea, edita, duplica y elimina; persiste solo en el dispositivo', () => {
    const s = useCharacterStore.getState()
    const r = s.add(draft('Lía'))
    expect('id' in r).toBe(true)
    const id = (r as { id: string }).id
    expect(readPersisted('characters')).toContain('Lía')
    expect(useCharacterStore.getState().update(id, draft('Lía Sol'))).toBeNull()
    expect(useCharacterStore.getState().characters[0]!.name).toBe('Lía Sol')
    const copy = useCharacterStore.getState().duplicate(id)
    expect(copy).toBeTruthy()
    expect(useCharacterStore.getState().characters).toHaveLength(2)
    useCharacterStore.getState().remove(id)
    expect(useCharacterStore.getState().characters.map((c) => c.name)).toEqual(['Lía Sol copia'])
  })
  it('valida antes de guardar y limita el número de personajes', () => {
    expect(useCharacterStore.getState().add(draft(''))).toHaveProperty('error')
    for (let i = 0; i < MAX_CHARACTERS; i++) useCharacterStore.getState().add(draft(`Personaje ${'abcdefghijklmn'[i]}`))
    expect(useCharacterStore.getState().add(draft('Otro'))).toEqual({ error: expect.stringMatching(/hasta/) })
  })
  it('al recargar ignora entradas corruptas del almacenamiento', async () => {
    useCharacterStore.getState().add(draft('Lía'))
    const raw = JSON.parse(readPersisted('characters')!)
    raw.state.characters.push({ id: 'bad', name: 'X', baseId: 'nope' })
    localStorage.setItem('teraph:characters', JSON.stringify(raw))
    await useCharacterStore.persist.rehydrate()
    expect(useCharacterStore.getState().characters.map((c) => c.name)).toEqual(['Lía'])
  })
  it('«Eliminar todos los datos» borra también los personajes', () => {
    useCharacterStore.getState().add(draft('Lía'))
    wipeAllData()
    expect(useCharacterStore.getState().characters).toHaveLength(0)
    expect(readPersisted('characters')).toBeNull()
  })
})

describe('CharacterStudioPage', () => {
  const renderPage = () =>
    render(
      <MemoryRouter>
        <CharacterStudioPage />
        <ConfirmHost />
      </MemoryRouter>,
    )

  it('crea un personaje y la vista previa refleja los cambios', async () => {
    renderPage()
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Lía' } })
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Rol base' })).getByRole('radio', { name: /Apoyo emocional/ }))
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Peinado' })).getByRole('radio', { name: 'Moño' }))
    expect(screen.getByRole('img', { name: /Avatar de Lía/ })).toBeInTheDocument()
    expect(screen.getByText(/nunca se guardarán/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar personaje' }))
    await screen.findByText('«Lía» guardado en este dispositivo.')
    const [c] = useCharacterStore.getState().characters
    expect(c).toMatchObject({ name: 'Lía', baseId: 'sofia', appearance: { hairStyle: 'bun' } })
    expect(screen.getByRole('heading', { name: 'Editando a Lía' })).toBeInTheDocument()
  })

  it('muestra el error de nombre y no guarda', () => {
    renderPage()
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Doctora Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar personaje' }))
    expect(screen.getByText(/profesión titulada/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(useCharacterStore.getState().characters).toHaveLength(0)
  })

  it('limita la personalidad a 3 rasgos', () => {
    renderPage()
    const pressed = () => screen.getAllByRole('button', { pressed: true }).length
    expect(pressed()).toBe(3)
    expect(screen.getByRole('button', { name: 'Humor' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Motivación/ }))
    expect(pressed()).toBe(2)
    fireEvent.click(screen.getByRole('button', { name: 'Humor' }))
    expect(pressed()).toBe(3)
  })

  it('eliminar pide confirmación', async () => {
    useCharacterStore.getState().add(draft('Marco'))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar a Marco' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Eliminar a Marco' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(useCharacterStore.getState().characters).toHaveLength(0))
  })
})
