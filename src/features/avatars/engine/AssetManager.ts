import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { disposeObject3D } from './resources'
import { isAllowedResourceUrl, MODEL_LIMITS, validateModelFile } from './modelValidation'

/**
 * AssetManager: carga de modelos glTF/GLB con caché y contador de referencias.
 * - Descarga con fetch (mismo origen o blob:), valida y parsea con GLTFLoader.
 * - Un LoadingManager bloquea cualquier URL que no sea data:, blob: o del mismo origen.
 * - Calcula estadísticas reales del modelo (no estimaciones).
 * - Libera geometrías, materiales y texturas cuando nadie usa ya el modelo.
 */

export interface ModelStats {
  bytes: number
  triangles: number
  vertices: number
  meshes: number
  skinnedMeshes: number
  materials: number
  textures: number
  maxTextureSize: number
  bones: string[]
  morphTargets: string[]
  clips: { name: string; duration: number; tracks: number }[]
}

export interface LoadedModel {
  key: string
  scene: THREE.Group
  animations: THREE.AnimationClip[]
  stats: ModelStats
}

/** Estadísticas exactas de un modelo ya parseado. */
export function computeModelStats(scene: THREE.Object3D, animations: THREE.AnimationClip[], bytes: number): ModelStats {
  let triangles = 0
  let vertices = 0
  let meshes = 0
  let skinnedMeshes = 0
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  const bones = new Set<string>()
  const morphs = new Set<string>()
  scene.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.add(o.name)
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    meshes++
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) skinnedMeshes++
    const g = m.geometry
    const pos = g.getAttribute('position')
    vertices += pos?.count ?? 0
    triangles += Math.floor((g.index ? g.index.count : (pos?.count ?? 0)) / 3)
    for (const name of Object.keys(m.morphTargetDictionary ?? {})) morphs.add(name)
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      materials.add(mat)
      for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) textures.add(v as THREE.Texture)
    }
  })
  let maxTextureSize = 0
  for (const t of textures) {
    const img = t.image as { width?: number; height?: number } | undefined
    maxTextureSize = Math.max(maxTextureSize, img?.width ?? 0, img?.height ?? 0)
  }
  return {
    bytes,
    triangles,
    vertices,
    meshes,
    skinnedMeshes,
    materials: materials.size,
    textures: textures.size,
    maxTextureSize,
    bones: [...bones],
    morphTargets: [...morphs].sort(),
    clips: animations.map((c) => ({ name: c.name, duration: Math.round(c.duration * 100) / 100, tracks: c.tracks.length })),
  }
}

/** Errores de complejidad tras el parseo (valores exactos). */
export function complexityErrors(s: ModelStats): string[] {
  const e: string[] = []
  if (s.triangles > MODEL_LIMITS.maxTriangles) e.push(`Demasiados triángulos (${s.triangles}).`)
  if (s.bones.length > MODEL_LIMITS.maxBones) e.push(`Demasiados huesos (${s.bones.length}).`)
  if (s.textures > MODEL_LIMITS.maxTextures) e.push(`Demasiadas texturas (${s.textures}).`)
  if (s.maxTextureSize > MODEL_LIMITS.maxTextureSize) e.push(`Textura demasiado grande (${s.maxTextureSize}px; máximo 4096).`)
  return e
}

const origin = () => (typeof location !== 'undefined' ? location.origin : 'http://localhost')

/** Cargador con lista blanca de URLs: ninguna textura o buffer puede salir a la red. */
function safeLoader(): GLTFLoader {
  const manager = new THREE.LoadingManager()
  manager.setURLModifier((url) => {
    if (isAllowedResourceUrl(url, origin())) return url
    console.warn('[TERAPH] Recurso externo bloqueado:', url.slice(0, 80))
    return 'data:application/octet-stream;base64,' // vacío: el parseo fallará de forma controlada
  })
  // Meshopt: decodificador incluido en three (WebAssembly embebido, sin red). KTX2/Draco no se
  // incluyen todavía (necesitan transcodificadores locales en public/): se rechazan al validar.
  return new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
}

/** Parsea un modelo ya en memoria (validado antes). */
export async function parseModel(buffer: ArrayBuffer, fileName: string, key: string): Promise<LoadedModel> {
  const report = validateModelFile(buffer, fileName)
  if (!report.ok) throw new Error(report.errors.join(' '))
  const gltf = await safeLoader().parseAsync(buffer, '')
  const scene = gltf.scene
  const stats = computeModelStats(scene, gltf.animations, buffer.byteLength)
  const errors = complexityErrors(stats)
  if (errors.length) {
    disposeObject3D(scene)
    throw new Error(errors.join(' '))
  }
  return { key, scene, animations: gltf.animations, stats }
}

/** Descarga (mismo origen o blob:) y parsea un modelo. */
export async function fetchModel(url: string, key = url, fetchImpl: typeof fetch = fetch): Promise<LoadedModel> {
  if (!isAllowedResourceUrl(url, origin())) throw new Error('Solo se cargan modelos del propio TERAPH o importados localmente.')
  const res = await fetchImpl(url)
  if (!res.ok) throw new Error(`No se pudo cargar el modelo (${res.status}).`)
  // Los servidores de SPA devuelven index.html (200) para rutas inexistentes.
  if ((res.headers.get('content-type') ?? '').includes('text/html')) throw new Error('No se encontró el modelo 3D.')
  const buffer = await res.arrayBuffer()
  return parseModel(buffer, url.split('?')[0] ?? url, key)
}

interface Entry {
  promise: Promise<LoadedModel>
  refs: number
  value?: LoadedModel
  failed?: boolean
  disposeTimer?: ReturnType<typeof setTimeout>
}

/**
 * Caché con contador de referencias. `acquire` devuelve una promesa estable (apta para
 * `use()` de React y Suspense); `release` libera la GPU cuando nadie usa el modelo (con un
 * pequeño margen para los remontajes de StrictMode y los cambios de calidad).
 */
export class AssetManager {
  private entries = new Map<string, Entry>()
  constructor(
    private readonly loader: (key: string) => Promise<LoadedModel> = (k) => fetchModel(k),
    private readonly graceMs = 1500,
  ) {}

  /** Promesa estable para una clave (no cuenta como referencia). */
  get(key: string): Promise<LoadedModel> {
    let e = this.entries.get(key)
    if (!e) {
      e = { promise: Promise.resolve(null as never), refs: 0 }
      const entry = e
      entry.promise = this.loader(key).then(
        (v) => {
          entry.value = v
          return v
        },
        (err: unknown) => {
          // El fallo se QUEDA en caché: si se borrara, cada render de React crearía una
          // promesa nueva y se reintentaría la descarga en bucle sin llegar nunca al fallback.
          entry.failed = true
          throw err
        },
      )
      this.entries.set(key, entry)
    }
    return e.promise
  }

  /** Olvida las cargas fallidas para poder reintentarlas (lo pide el AvatarEngine al reintentar). */
  clearFailed() {
    for (const [k, e] of this.entries) if (e.failed) this.entries.delete(k)
  }

  /** Registra un modelo ya parseado (importación local). */
  put(model: LoadedModel) {
    this.evict(model.key)
    this.entries.set(model.key, { promise: Promise.resolve(model), refs: 0, value: model })
  }

  acquire(key: string) {
    const e = this.entries.get(key)
    if (!e) return
    if (e.disposeTimer) clearTimeout(e.disposeTimer)
    e.disposeTimer = undefined
    e.refs++
  }

  release(key: string) {
    const e = this.entries.get(key)
    if (!e) return
    e.refs = Math.max(0, e.refs - 1)
    if (e.refs === 0) e.disposeTimer = setTimeout(() => this.evict(key), this.graceMs)
  }

  /** Libera ya un modelo (geometrías, materiales y texturas). */
  evict(key: string) {
    const e = this.entries.get(key)
    if (!e) return
    if (e.disposeTimer) clearTimeout(e.disposeTimer)
    this.entries.delete(key)
    if (e.value) disposeObject3D(e.value.scene)
  }

  has = (key: string) => this.entries.has(key)
  refs = (key: string) => this.entries.get(key)?.refs ?? 0
  keys = () => [...this.entries.keys()]
}

/** Instancia compartida de la aplicación. */
export const assetManager = new AssetManager()
