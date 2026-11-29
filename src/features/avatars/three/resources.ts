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
