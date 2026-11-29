import type {
  Accessory,
  AssistantConfig,
  AssistantId,
  AvatarAppearance,
  CharacterDraft,
  CustomCharacter,
  HairStyle,
  OutfitStyle,
} from '@/core/types'
import { ASSISTANT_MAP, isAssistantId } from '@/config/assistants'
import { mixHex } from '@/features/avatars/expression'

/**
 * Catálogo y reglas del Estudio de personajes (lógica pura, sin React → testeable).
 * Todo es local: no hay imágenes externas ni servicios. Coste 0 €.
 */

export const MAX_CHARACTERS = 12
export const MAX_NAME_LENGTH = 24
export const MAX_TRAITS = 3

export interface Swatch {
  value: string
  label: string
}

/** Tonos de piel (base + sombra) variados y realistas. */
export const SKIN_TONES: { skin: string; shade: string; label: string }[] = [
  { skin: '#F6D7C3', shade: '#E2B79E', label: 'Muy clara' },
  { skin: '#F1C9A8', shade: '#DDA987', label: 'Clara cálida' },
  { skin: '#E7B996', shade: '#CE9A76', label: 'Clara dorada' },
  { skin: '#D9A47F', shade: '#BF8763', label: 'Media' },
  { skin: '#C68B64', shade: '#A9714D', label: 'Morena' },
  { skin: '#A86F4C', shade: '#8C5839', label: 'Morena oscura' },
  { skin: '#8A5537', shade: '#6F4029', label: 'Oscura' },
  { skin: '#5F3A26', shade: '#4A2C1C', label: 'Muy oscura' },
]

export const HAIR_COLORS: Swatch[] = [
  { value: '#16131C', label: 'Negro' },
  { value: '#2B1E19', label: 'Castaño oscuro' },
  { value: '#4A2F27', label: 'Castaño' },
  { value: '#7A4B2E', label: 'Castaño claro' },
  { value: '#B07A3F', label: 'Rubio oscuro' },
  { value: '#D9B26A', label: 'Rubio' },
  { value: '#9C3B23', label: 'Pelirrojo' },
  { value: '#9DA0A8', label: 'Canoso' },
]

export const EYE_COLORS: Swatch[] = [
  { value: '#231A14', label: 'Marrón oscuro' },
  { value: '#5A3A22', label: 'Marrón' },
  { value: '#6B5A2E', label: 'Avellana' },
  { value: '#3F6B4A', label: 'Verde' },
  { value: '#3C5F86', label: 'Azul' },
  { value: '#5E6670', label: 'Gris' },
]

export const OUTFIT_COLORS: Swatch[] = [
  { value: '#E9E2F7', label: 'Lavanda claro' },
  { value: '#F2EEE8', label: 'Marfil' },
  { value: '#1E2A48', label: 'Azul marino' },
  { value: '#24323A', label: 'Pizarra' },
  { value: '#2B2440', label: 'Berenjena' },
  { value: '#2F4A3E', label: 'Verde bosque' },
  { value: '#6B3A3A', label: 'Granate' },
  { value: '#3A3A40', label: 'Grafito' },
]

/** Colores de acento: identidad del personaje (halo, etiquetas, detalles de ropa). */
export const ACCENT_COLORS: Swatch[] = [
  { value: '#A99BFF', label: 'Lavanda' },
  { value: '#5B8CFF', label: 'Azul' },
  { value: '#3FC1C9', label: 'Turquesa' },
  { value: '#43C59E', label: 'Verde' },
  { value: '#F2B84B', label: 'Ámbar' },
  { value: '#F08A6C', label: 'Coral' },
  { value: '#E772B0', label: 'Rosa' },
  { value: '#9B6BFF', label: 'Violeta' },
]

export const HAIR_STYLES: { value: HairStyle; label: string }[] = [
  { value: 'long-wavy', label: 'Largo ondulado' },
  { value: 'bob', label: 'Media melena' },
  { value: 'bun', label: 'Moño' },
  { value: 'side-part', label: 'Raya al lado' },
  { value: 'short-crop', label: 'Corto' },
  { value: 'textured', label: 'Texturizado' },
]

export const OUTFIT_STYLES: { value: OutfitStyle; label: string }[] = [
  { value: 'cardigan', label: 'Cárdigan' },
  { value: 'turtleneck', label: 'Cuello alto' },
  { value: 'blazer-open', label: 'Blazer abierta' },
  { value: 'suit-tie', label: 'Traje y corbata' },
  { value: 'coat', label: 'Abrigo' },
  { value: 'jacket-high', label: 'Chaqueta técnica' },
]

export const ACCESSORIES: { value: Accessory; label: string }[] = [
  { value: 'none', label: 'Ninguno' },
  { value: 'glasses', label: 'Gafas' },
  { value: 'pendant', label: 'Colgante' },
  { value: 'earpiece', label: 'Auricular' },
]

export const BROWS: { value: AvatarAppearance['brows']; label: string }[] = [
  { value: 'soft', label: 'Suaves' },
  { value: 'straight', label: 'Rectas' },
  { value: 'strong', label: 'Marcadas' },
]

/** Rasgos como sustantivos: neutros en género, válidos para cualquier personaje. */
export const PERSONALITY_TRAITS = [
  'Empatía',
  'Calma',
  'Cercanía',
  'Franqueza',
  'Paciencia',
  'Optimismo',
  'Rigor',
  'Precisión',
  'Humor',
  'Motivación',
  'Serenidad',
  'Curiosidad',
] as const

/** Rasgos sugeridos al elegir cada rol base. */
const DEFAULT_TRAITS: Record<AssistantId, string[]> = {
  sofia: ['Empatía', 'Calma', 'Cercanía'],
  adrian: ['Rigor', 'Precisión', 'Franqueza'],
  hector: ['Serenidad', 'Franqueza', 'Calma'],
  elena: ['Cercanía', 'Rigor', 'Paciencia'],
  daniel: ['Rigor', 'Paciencia', 'Optimismo'],
  nora: ['Motivación', 'Optimismo', 'Curiosidad'],
}

export const defaultTraits = (baseId: AssistantId) => [...DEFAULT_TRAITS[baseId]]

export const BASE_ROLE_IDS: AssistantId[] = ['sofia', 'adrian', 'hector', 'elena', 'daniel', 'nora']

/**
 * Palabras que atribuirían una profesión titulada o una autoridad. Un personaje es
 * siempre una IA: no puede llamarse «Doctora…», «Abogado…» ni «Policía…».
 */
const FORBIDDEN_NAME_PARTS = [
  'doctor',
  'doctora',
  'dr',
  'dra',
  'medico',
  'medica',
  'abogado',
  'abogada',
  'psicologo',
  'psicologa',
  'psiquiatra',
  'terapeuta',
  'policia',
  'agente',
  'guardia',
  'juez',
  'jueza',
  'notario',
  'notaria',
  'enfermero',
  'enfermera',
]

const HEX = /^#[0-9a-f]{6}$/i

const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Limpia el nombre: sin espacios sobrantes, sin caracteres de marcado, longitud máxima. */
export function sanitizeName(raw: string): string {
  return raw
    .replace(/[<>{}[\]\\/"`$]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
}

/** Devuelve un mensaje de error en español, o `null` si el nombre es válido. */
export function validateName(raw: string): string | null {
  const name = sanitizeName(raw)
  if (!name) return 'Ponle un nombre a tu personaje.'
  if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.'
  if (!/^[\p{L}][\p{L}\p{M}' .-]*$/u.test(name)) return 'Usa solo letras, espacios, guiones o apóstrofos.'
  const words = strip(name).split(/[\s.'-]+/)
  if (words.some((w) => FORBIDDEN_NAME_PARTS.includes(w)))
    return 'El nombre no puede atribuir una profesión titulada o una autoridad: los personajes son IA.'
  return null
}

export const softColor = (color: string) => mixHex(color, '#ffffff', 0.55)

/** Borrador inicial: copia la apariencia del especialista base. */
export function defaultDraft(baseId: AssistantId = 'nora'): CharacterDraft {
  const base = ASSISTANT_MAP[baseId]
  const { model: _model, ...appearance } = base.avatar
  return {
    name: '',
    baseId,
    appearance,
    color: base.color,
    personality: defaultTraits(baseId),
    expressiveness: base.expressiveness,
  }
}

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length) % list.length]!

/** «Sorpréndeme»: combina rasgos al azar manteniendo el rol y el nombre del borrador. */
export function randomizeAppearance(draft: CharacterDraft, rng: () => number = Math.random): CharacterDraft {
  const skin = pick(SKIN_TONES, rng)
  const accent = pick(ACCENT_COLORS, rng).value
  const traits = new Set<string>()
  while (traits.size < MAX_TRAITS) traits.add(pick(PERSONALITY_TRAITS, rng))
  return {
    ...draft,
    color: accent,
    personality: [...traits],
    appearance: {
      skin: skin.skin,
      skinShade: skin.shade,
      hair: pick(HAIR_COLORS, rng).value,
      hairStyle: pick(HAIR_STYLES, rng).value,
      eyes: pick(EYE_COLORS, rng).value,
      brows: pick(BROWS, rng).value,
      outfit: pick(OUTFIT_COLORS, rng).value,
      outfitAccent: accent,
      outfitStyle: pick(OUTFIT_STYLES, rng).value,
      accessory: pick(ACCESSORIES, rng).value,
    },
  }
}

/**
 * Convierte un personaje en un `AssistantConfig` para el AvatarEngine y la interfaz.
 * Conserva el `id`, el protocolo, los límites y `sensitiveDomain` del especialista base:
 * cambiar la apariencia nunca relaja la privacidad ni la seguridad.
 */
export function characterToAssistant(c: CharacterDraft & { id?: string }): AssistantConfig {
  const base = ASSISTANT_MAP[c.baseId]
  const name = sanitizeName(c.name) || 'Tu personaje'
  return {
    ...base,
    name,
    personality: c.personality.slice(0, MAX_TRAITS),
    expressiveness: Math.min(1, Math.max(0.3, c.expressiveness)),
    color: c.color,
    colorSoft: softColor(c.color),
    tagline: `${base.specialty} · personaje personalizado`,
    welcomeMessage: base.welcomeMessage.split(base.name).join(name),
    // Sin modelo 3D: el SVG es paramétrico; el 3D de personajes propios es una fase futura.
    avatar: { ...c.appearance },
  }
}

/** Valida datos leídos del almacenamiento (pueden estar corruptos o ser de otra versión). */
export function normalizeCharacter(raw: unknown): CustomCharacter | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<CustomCharacter>
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.baseId !== 'string') return null
  if (!isAssistantId(r.baseId) || validateName(r.name)) return null
  const a = r.appearance
  if (!a || typeof a !== 'object') return null
  const colors = [a.skin, a.skinShade, a.hair, a.eyes, a.outfit, a.outfitAccent, r.color]
  if (!colors.every((v) => typeof v === 'string' && HEX.test(v))) return null
  if (!HAIR_STYLES.some((h) => h.value === a.hairStyle)) return null
  if (!OUTFIT_STYLES.some((o) => o.value === a.outfitStyle)) return null
  if (!ACCESSORIES.some((x) => x.value === a.accessory)) return null
  if (!BROWS.some((b) => b.value === a.brows)) return null
  const personality = Array.isArray(r.personality)
    ? r.personality.filter((p): p is string => typeof p === 'string' && (PERSONALITY_TRAITS as readonly string[]).includes(p))
    : []
  return {
    id: r.id,
    name: sanitizeName(r.name),
    baseId: r.baseId,
    appearance: {
      skin: a.skin,
      skinShade: a.skinShade,
      hair: a.hair,
      hairStyle: a.hairStyle,
      eyes: a.eyes,
      brows: a.brows,
      outfit: a.outfit,
      outfitAccent: a.outfitAccent,
      outfitStyle: a.outfitStyle,
      accessory: a.accessory,
    },
    color: r.color!,
    personality: personality.slice(0, MAX_TRAITS),
    expressiveness: typeof r.expressiveness === 'number' ? Math.min(1, Math.max(0.3, r.expressiveness)) : 0.8,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  }
}
