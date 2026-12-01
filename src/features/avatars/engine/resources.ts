import type { Material, Object3D, Texture } from 'three'

/** ¿El navegador puede crear un contexto WebGL2 (o WebGL1 como mínimo)? */
export function detectWebGL(
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): 'webgl2' | 'webgl' | null {
  if (!doc) return null
  try {
    const canvas = doc.createElement('canvas')
    if (canvas.getContext('webgl2')) return 'webgl2'
    if (canvas.getContext('webgl')) return 'webgl'
  } catch {
    /* sin WebGL */
  }
  return null
}

export interface DisposeReport {
  geometries: number
  materials: number
  textures: number
}

/**
 * Libera geometrías, materiales y texturas de un subárbol (gestión de recursos WebGL).
 * Cuenta cada recurso una sola vez aunque esté compartido.
 */
export function disposeObject3D(root: Object3D): DisposeReport {
  const geometries = new Set<{ dispose: () => void }>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  root.traverse((obj) => {
    const mesh = obj as Object3D & { geometry?: { dispose: () => void }; material?: Material | Material[] }
    if (mesh.geometry) geometries.add(mesh.geometry)
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    for (const m of mats) {
      materials.add(m)
      for (const value of Object.values(m)) {
        if (value && typeof value === 'object' && (value as Texture).isTexture) textures.add(value as Texture)
      }
    }
  })
  geometries.forEach((g) => g.dispose())
  textures.forEach((t) => t.dispose())
  materials.forEach((m) => m.dispose())
  return { geometries: geometries.size, materials: materials.size, textures: textures.size }
}

/**
 * ESTIMACIÓN de memoria de GPU de un modelo (MB): bytes de los atributos de geometría
 * (incluidos morph targets) + texturas RGBA con mipmaps (×1,33). Es una aproximación:
 * el consumo real depende del driver y no se puede medir desde WebGL.
 */
export function estimateGpuMemoryMb(root: Object3D): number {
  let bytes = 0
  const seenGeo = new Set<unknown>()
  const seenTex = new Set<Texture>()
  root.traverse((obj) => {
    const mesh = obj as Object3D & {
      geometry?: {
        attributes: Record<string, { array: ArrayLike<number> & { byteLength: number } }>
        morphAttributes: Record<string, { array: { byteLength: number } }[]>
        index: { array: { byteLength: number } } | null
      }
      material?: Material | Material[]
    }
    const g = mesh.geometry
    if (g && !seenGeo.has(g)) {
      seenGeo.add(g)
      for (const a of Object.values(g.attributes)) bytes += a.array.byteLength
      for (const list of Object.values(g.morphAttributes ?? {})) for (const a of list) bytes += a.array.byteLength
      if (g.index) bytes += g.index.array.byteLength
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    for (const m of mats)
      for (const v of Object.values(m))
        if (v && typeof v === 'object' && (v as Texture).isTexture && !seenTex.has(v as Texture)) {
          seenTex.add(v as Texture)
          const img = (v as Texture).image as { width?: number; height?: number } | undefined
          bytes += (img?.width ?? 0) * (img?.height ?? 0) * 4 * 1.33
        }
  })
  return Math.round((bytes / 1048576) * 100) / 100
}
