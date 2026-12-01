import { describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { REQUIRED_MORPH_TARGETS } from '@/features/avatars/rig/blendshapes'
import { REQUIRED_CLIPS } from '@/features/avatars/engine/animationPlan'
import { ASSISTANT_MAP } from '@/config/assistants'

/**
 * Validación del modelo provisional de Sofía contra AVATAR_SPECIFICATION.md (§4–§6).
 * Se carga con el mismo GLTFLoader que usa la app (sin WebGL).
 */
const FILE = fileURLToPath(new URL('../../public/models/sofia.glb', import.meta.url))

function load(buffer: ArrayBuffer): Promise<GLTF> {
  return new Promise((ok, fail) => new GLTFLoader().parse(buffer, '', ok, fail))
}

const buf = readFileSync(FILE)
const gltfPromise = load(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))

describe('Modelo 3D de Sofía (provisional)', () => {
  it('el archivo existe y respeta el presupuesto de tamaño (≤ 6 MB)', () => {
    expect(statSync(FILE).size).toBeLessThan(6 * 1024 * 1024)
  })

  it('contiene los 41 morph targets obligatorios con sus nombres exactos', async () => {
    const gltf = await gltfPromise
    const names = new Set<string>()
    gltf.scene.traverse((o) => Object.keys((o as THREE.Mesh).morphTargetDictionary ?? {}).forEach((n) => names.add(n)))
    const missing = REQUIRED_MORPH_TARGETS.filter((n) => !names.has(n))
    expect(missing).toEqual([])
  })

  it('contiene los 8 clips de animación de la especificación', async () => {
    const gltf = await gltfPromise
    expect(gltf.animations.map((a) => a.name).sort()).toEqual([...REQUIRED_CLIPS].sort())
  })

  it('tiene el esqueleto mínimo y un torso con skinning real', async () => {
    const gltf = await gltfPromise
    for (const b of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftEye', 'RightEye', 'Jaw']) {
      expect(gltf.scene.getObjectByName(b), b).toBeTruthy()
    }
    let skinned = 0
    gltf.scene.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned++
    })
    expect(skinned).toBeGreaterThanOrEqual(1)
  })

  it('respeta el presupuesto de polígonos (≤ 40.000 triángulos, nivel high)', async () => {
    const gltf = await gltfPromise
    let tris = 0
    gltf.scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry
      if (g) tris += (g.index ? g.index.count : g.attributes.position!.count) / 3
    })
    expect(tris).toBeLessThan(40_000)
  })

  it('está marcado como provisional en el archivo y en la configuración', async () => {
    const gltf = await gltfPromise
    const meta = gltf.scene.getObjectByName('Sofia_Placeholder')?.userData?.teraph
    expect(meta?.status).toBe('placeholder')
    expect(ASSISTANT_MAP.sofia.avatar.model?.status).toBe('placeholder')
  })

  it('solo Sofía tiene modelo 3D en esta fase', () => {
    for (const id of ['adrian', 'hector', 'elena', 'daniel', 'nora'] as const)
      expect(ASSISTANT_MAP[id].avatar.model).toBeUndefined()
  })
})
