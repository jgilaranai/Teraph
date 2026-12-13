import type { AnimationQuality } from '@/core/types'
import type { AvatarDefinition, BoneMap } from './types'
import { EMOTION_CLIPS } from './animationPlan'

/**
 * Registro centralizado de avatares 3D.
 * Cada personaje se describe con datos (modelo, escala, huesos, mapeos, cámara, luz,
 * escenario, calidad y fallback). El motor carga cualquier definición compatible.
 */

const BASE = typeof import.meta.env !== 'undefined' ? (import.meta.env.BASE_URL ?? '/') : '/'

/**
 * Sofía V3 (activa): prototipo procedural con 7 clips emocionales. Sigue siendo PROVISIONAL
 * (así lo declara el propio archivo). Supera el presupuesto de 40.000 triángulos de la
 * especificación (77.728): ver AVATAR_ASSET_REPORT.md.
 */
export const SOFIA_DEFINITION: AvatarDefinition = {
  id: 'sofia',
  label: 'Sofía V3 (prototipo emocional)',
  model: { url: `${BASE}models/Sofia-v3.glb`, format: 'glb', sizeBytes: 3_128_480 },
  status: 'placeholder',
  transform: { scale: 1, position: [0, 0, 0], rotationY: 0 },
  animations: {
    base: 'idle_breathe',
    listen: 'listen_lean',
    think: 'think_look',
    talk: ['talk_gesture_a', 'talk_gesture_b', 'talk_gesture_c'],
    nod: 'nod_small',
    error: 'concern_settle',
  },
  bones: {
    head: 'Head',
    neck: 'Neck',
    spine: 'Spine1',
    chest: 'Spine2',
    leftEye: 'LeftEye',
    rightEye: 'RightEye',
    jaw: 'Jaw',
  },
  // El modelo usa ya los nombres canónicos: mapeos vacíos.
  expressionMap: {},
  visemeMap: {},
  emotionClips: Object.fromEntries(EMOTION_CLIPS.map((c) => [c.replace('emotion_', ''), c])),
  camera: { preset: 'medium' },
  lighting: 'calm',
  environment: 'consultation',
  quality: { default: 'high', max: 'high' },
  // Si V3 no carga, se usa la versión anterior; si tampoco, el avatar SVG.
  fallback: { renderer: 'svg', modelId: 'sofia-v2' },
  license:
    'Original de TERAPH, procedural (metadatos del archivo: «generado por scripts/avatar/sofia-v3.mjs»; ese script no está en el repositorio). Sin recursos de terceros.',
}

/** Sofía V2 (anterior): se conserva como respaldo y para comparar en el Avatar Studio. */
export const SOFIA_V2_DEFINITION: AvatarDefinition = {
  ...SOFIA_DEFINITION,
  id: 'sofia-v2',
  label: 'Sofía V2 (anterior · respaldo)',
  model: { url: `${BASE}models/sofia.glb`, format: 'glb', sizeBytes: 920_472 },
  emotionClips: undefined,
  fallback: { renderer: 'svg' },
  license: 'Original de TERAPH, generado por código (scripts/avatar/build-sofia-placeholder.mjs). Sin recursos de terceros.',
}

const registry = new Map<string, AvatarDefinition>([
  [SOFIA_DEFINITION.id, SOFIA_DEFINITION],
  [SOFIA_V2_DEFINITION.id, SOFIA_V2_DEFINITION],
])

export function registerAvatar(def: AvatarDefinition) {
  const problems = validateDefinition(def)
  if (problems.length) throw new Error(`Definición de avatar no válida (${def.id}): ${problems.join('; ')}`)
  registry.set(def.id, def)
}

export function unregisterAvatar(id: string) {
  if (id !== SOFIA_DEFINITION.id && id !== SOFIA_V2_DEFINITION.id) registry.delete(id)
}

export const getAvatarDefinition = (id: string) => registry.get(id)
export const listAvatarDefinitions = () => [...registry.values()]

const QUALITY_ORDER: AnimationQuality[] = ['low', 'medium', 'high']

/** Comprobaciones estáticas de una definición (sin cargar el modelo). */
export function validateDefinition(def: AvatarDefinition): string[] {
  const p: string[] = []
  if (!/^[a-z0-9:_-]{2,64}$/i.test(def.id)) p.push('id inválido')
  if (!def.model.url) p.push('falta la ruta del modelo')
  if (!(def.transform.scale > 0 && def.transform.scale < 100)) p.push('escala fuera de rango')
  if (QUALITY_ORDER.indexOf(def.quality.default) > QUALITY_ORDER.indexOf(def.quality.max))
    p.push('la calidad por defecto supera la máxima')
  return p
}

/** Limita la calidad pedida a la máxima que admite el avatar. */
export function capQuality(requested: AnimationQuality, def: Pick<AvatarDefinition, 'quality'>): AnimationQuality {
  return QUALITY_ORDER[Math.min(QUALITY_ORDER.indexOf(requested), QUALITY_ORDER.indexOf(def.quality.max))]!
}

/* ───────────── Mapeo automático (modelos importados) ───────────── */

const BONE_PATTERNS: Record<keyof BoneMap, RegExp[]> = {
  head: [/^head$/i, /(^|[:_ .])head$/i, /^head(_|\.)?0*1?$/i],
  neck: [/^neck$/i, /(^|[:_ .])neck$/i, /neck/i],
  spine: [/^spine1$/i, /(^|[:_ .])spine1$/i, /^spine$/i, /(^|[:_ .])spine$/i],
  chest: [/^spine2$/i, /(^|[:_ .])spine2$/i, /chest/i, /upperchest/i],
  leftEye: [/^lefteye$/i, /(^|[:_ .])lefteye$/i, /eye[_.]?l$/i, /^l[_.]?eye$/i],
  rightEye: [/^righteye$/i, /(^|[:_ .])righteye$/i, /eye[_.]?r$/i, /^r[_.]?eye$/i],
  jaw: [/^jaw$/i, /(^|[:_ .])jaw$/i, /jaw/i],
}

/**
 * Deduce el mapa de huesos a partir de los nombres del esqueleto (convenciones habituales:
 * Mixamo «mixamorig:Head», VRM/Blender «Head», «eye.L»…). Devuelve solo lo encontrado.
 */
export function autoBoneMap(boneNames: string[]): BoneMap {
  const out: BoneMap = {}
  for (const key of Object.keys(BONE_PATTERNS) as (keyof BoneMap)[]) {
    for (const re of BONE_PATTERNS[key]) {
      const hit = boneNames.find((n) => re.test(n) && !Object.values(out).includes(n))
      if (hit) {
        out[key] = hit
        break
      }
    }
  }
  return out
}

/** Mapea nombres canónicos a los del modelo ignorando mayúsculas, «_» y prefijos tipo «blendShape1.». */
export function autoMorphMap(canonical: readonly string[], modelNames: string[]): Record<string, string> {
  const norm = (s: string) =>
    s
      .replace(/^.*\./, '')
      .replace(/[_\s-]/g, '')
      .toLowerCase()
  const index = new Map(modelNames.map((n) => [norm(n), n]))
  const out: Record<string, string> = {}
  for (const c of canonical) {
    const hit = index.get(norm(c))
    if (hit && hit !== c) out[c] = hit
  }
  return out
}

/** Definición genérica para un modelo importado en el Avatar Studio. */
export function importedDefinition(
  id: string,
  label: string,
  url: string,
  format: 'glb' | 'gltf',
  sizeBytes: number,
): AvatarDefinition {
  return {
    ...SOFIA_DEFINITION,
    id,
    label,
    model: { url, format, sizeBytes },
    status: 'imported',
    animations: {}, // se deducen al cargar (ver AvatarController.inferAnimationRoles)
    bones: {}, // se deducen al cargar con autoBoneMap
    environment: 'none',
    lighting: 'studio',
    license: 'Archivo local importado para previsualización. No se sube ni se guarda.',
  }
}
