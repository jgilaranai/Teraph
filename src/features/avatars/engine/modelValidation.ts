/**
 * Validación de modelos glTF 2.0 ANTES de entregarlos al cargador (lógica pura, sin three).
 *
 * Seguridad de la importación local (Avatar Studio):
 * - glTF es un formato de DATOS: no contiene código ejecutable. Aun así se comprueba todo.
 * - Se rechaza cualquier URI externa (http, https, //, rutas relativas, file:, javascript:…):
 *   solo se admiten recursos incrustados (chunk binario del GLB o `data:`). Así la importación
 *   no puede hacer peticiones de red.
 * - Se rechazan extensiones obligatorias que necesitarían decodificadores no incluidos.
 * - Se limitan tamaño y complejidad (ver MODEL_LIMITS).
 */

export const MODEL_LIMITS = {
  maxBytes: 30 * 1024 * 1024,
  maxTriangles: 300_000,
  maxBones: 256,
  maxTextures: 32,
  maxTextureSize: 4096,
  maxMorphTargets: 256,
  maxAnimations: 64,
} as const

/** Extensiones obligatorias que el cargador soporta sin decodificadores externos. */
const SUPPORTED_REQUIRED_EXTENSIONS = new Set([
  'KHR_materials_unlit',
  'KHR_texture_transform',
  'KHR_mesh_quantization',
  'KHR_materials_emissive_strength',
  'EXT_meshopt_compression', // decodificador incluido en three (sin red)
])

const GLB_MAGIC = 0x46546c67 // 'glTF'
const CHUNK_JSON = 0x4e4f534a // 'JSON'

export interface ContainerReport {
  ok: boolean
  format: 'glb' | 'gltf' | null
  errors: string[]
  warnings: string[]
  /** Estimaciones a partir de la cabecera (los valores exactos se calculan tras el parseo). */
  summary: {
    bytes: number
    meshes: number
    primitives: number
    skins: number
    joints: number
    animations: number
    images: number
    morphTargets: number
    estimatedTriangles: number
  }
}

interface GltfJson {
  asset?: { version?: string }
  buffers?: { uri?: string; byteLength?: number }[]
  images?: { uri?: string; bufferView?: number; mimeType?: string }[]
  meshes?: { primitives?: { indices?: number; attributes?: Record<string, number>; targets?: unknown[]; mode?: number }[] }[]
  skins?: { joints?: number[] }[]
  animations?: unknown[]
  accessors?: { count?: number }[]
  extensionsRequired?: string[]
  extensionsUsed?: string[]
}

const isEmbedded = (uri: string | undefined, kind: 'buffer' | 'image') => {
  if (uri === undefined) return true
  if (kind === 'buffer') return /^data:application\/(octet-stream|gltf-buffer);base64,/i.test(uri)
  return /^data:image\/(png|jpeg|webp);base64,/i.test(uri)
}

/** Lee el contenedor (GLB binario o GLTF JSON) y devuelve su JSON, o un error legible. */
export function readContainer(
  buffer: ArrayBuffer,
  fileName: string,
): { format: 'glb' | 'gltf'; json: GltfJson } | { error: string } {
  if (buffer.byteLength < 20) return { error: 'El archivo está vacío o es demasiado pequeño.' }
  const view = new DataView(buffer)
  if (view.getUint32(0, true) === GLB_MAGIC) {
    const version = view.getUint32(4, true)
    const length = view.getUint32(8, true)
    if (version !== 2) return { error: `GLB versión ${version}: solo se admite glTF 2.0.` }
    if (length !== buffer.byteLength) return { error: 'El GLB está truncado o dañado (la longitud no coincide).' }
    const chunkLength = view.getUint32(12, true)
    if (view.getUint32(16, true) !== CHUNK_JSON || 20 + chunkLength > length)
      return { error: 'El GLB no tiene un bloque JSON válido.' }
    try {
      const text = new TextDecoder().decode(new Uint8Array(buffer, 20, chunkLength))
      return { format: 'glb', json: JSON.parse(text) as GltfJson }
    } catch {
      return { error: 'El JSON interno del GLB no es válido.' }
    }
  }
  if (/\.gltf$/i.test(fileName)) {
    try {
      return { format: 'gltf', json: JSON.parse(new TextDecoder().decode(buffer)) as GltfJson }
    } catch {
      return { error: 'El archivo .gltf no es un JSON válido.' }
    }
  }
  return { error: 'Formato no reconocido: usa un archivo .glb o .gltf (glTF 2.0).' }
}

/** Valida un modelo antes de cargarlo. No ejecuta ni descarga nada. */
export function validateModelFile(buffer: ArrayBuffer, fileName: string): ContainerReport {
  const summary = {
    bytes: buffer.byteLength,
    meshes: 0,
    primitives: 0,
    skins: 0,
    joints: 0,
    animations: 0,
    images: 0,
    morphTargets: 0,
    estimatedTriangles: 0,
  }
  const report: ContainerReport = { ok: false, format: null, errors: [], warnings: [], summary }
  if (buffer.byteLength > MODEL_LIMITS.maxBytes) {
    report.errors.push(`Archivo demasiado grande (${(buffer.byteLength / 1048576).toFixed(1)} MB; máximo 30 MB).`)
    return report
  }
  const c = readContainer(buffer, fileName)
  if ('error' in c) {
    report.errors.push(c.error)
    return report
  }
  report.format = c.format
  const j = c.json
  if (!j.asset?.version?.startsWith('2')) report.errors.push('Solo se admite glTF 2.0 (asset.version).')

  // Referencias externas: prohibidas (sin peticiones de red ni acceso a otros archivos).
  ;(j.buffers ?? []).forEach((b, i) => {
    if (!isEmbedded(b.uri, 'buffer'))
      report.errors.push(
        `El buffer ${i} apunta a un recurso externo («${String(b.uri).slice(0, 60)}»). Usa un GLB autocontenido.`,
      )
  })
  ;(j.images ?? []).forEach((img, i) => {
    if (!isEmbedded(img.uri, 'image'))
      report.errors.push(`La imagen ${i} apunta a un recurso externo o no admitido. Incrusta las texturas (PNG, JPEG o WebP).`)
    if (img.mimeType && !/^image\/(png|jpeg|webp)$/i.test(img.mimeType))
      report.errors.push(`La imagen ${i} usa un formato no admitido (${img.mimeType}).`)
  })

  for (const ext of j.extensionsRequired ?? []) {
    if (!SUPPORTED_REQUIRED_EXTENSIONS.has(ext))
      report.errors.push(`Extensión obligatoria no admitida en el Studio: ${ext} (requiere un decodificador no incluido).`)
  }

  // Resumen y estimaciones de complejidad.
  const acc = j.accessors ?? []
  summary.meshes = j.meshes?.length ?? 0
  for (const m of j.meshes ?? []) {
    for (const p of m.primitives ?? []) {
      summary.primitives++
      const mode = p.mode ?? 4
      if (mode !== 4) continue // solo triángulos
      const count = p.indices !== undefined ? acc[p.indices]?.count : acc[p.attributes?.POSITION ?? -1]?.count
      summary.estimatedTriangles += Math.floor((count ?? 0) / 3)
      summary.morphTargets = Math.max(summary.morphTargets, p.targets?.length ?? 0)
    }
  }
  summary.skins = j.skins?.length ?? 0
  summary.joints = new Set((j.skins ?? []).flatMap((s) => s.joints ?? [])).size
  summary.animations = j.animations?.length ?? 0
  summary.images = j.images?.length ?? 0

  if (summary.meshes === 0) report.errors.push('El modelo no contiene mallas.')
  if (summary.estimatedTriangles > MODEL_LIMITS.maxTriangles)
    report.errors.push(`Demasiados triángulos (~${summary.estimatedTriangles.toLocaleString('es-ES')}; máximo 300.000).`)
  if (summary.joints > MODEL_LIMITS.maxBones) report.errors.push(`Demasiados huesos (${summary.joints}; máximo 256).`)
  if (summary.images > MODEL_LIMITS.maxTextures) report.errors.push(`Demasiadas texturas (${summary.images}; máximo 32).`)
  if (summary.morphTargets > MODEL_LIMITS.maxMorphTargets)
    report.errors.push(`Demasiados morph targets (${summary.morphTargets}; máximo 256).`)
  if (summary.animations > MODEL_LIMITS.maxAnimations)
    report.errors.push(`Demasiadas animaciones (${summary.animations}; máximo 64).`)
  if (summary.skins === 0) report.warnings.push('Sin esqueleto: no habrá animación esquelética, mirada ni cabeza.')
  if (summary.morphTargets === 0) report.warnings.push('Sin morph targets: no habrá expresiones ni labios.')
  if (buffer.byteLength > 6 * 1024 * 1024) report.warnings.push('Supera los 6 MB recomendados para TERAPH.')

  report.ok = report.errors.length === 0
  return report
}

/** Lista blanca de URLs que el cargador puede resolver (sin red externa). */
export function isAllowedResourceUrl(url: string, origin: string): boolean {
  if (/^(data|blob):/i.test(url)) return true
  try {
    const u = new URL(url, origin)
    return u.origin === origin && /^https?:$/.test(u.protocol)
  } catch {
    return false
  }
}
