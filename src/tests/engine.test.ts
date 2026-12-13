import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { AvatarController } from '@/features/avatars/engine/AvatarController'
import { inferAnimationRoles, stateClip } from '@/features/avatars/engine/AnimationController'
import { AssetManager, computeModelStats, parseModel, type LoadedModel } from '@/features/avatars/engine/AssetManager'
import {
  autoBoneMap,
  autoMorphMap,
  capQuality,
  getAvatarDefinition,
  importedDefinition,
  SOFIA_DEFINITION,
  validateDefinition,
} from '@/features/avatars/engine/avatarRegistry'
import { CAMERA_PRESETS, computeCameraPose, measureBounds, type ModelBounds } from '@/features/avatars/engine/CameraController'
import { combineGaze, gazeToMorphs } from '@/features/avatars/engine/GazeController'
import { resolveLighting } from '@/features/avatars/engine/LightingController'
import { isAllowedResourceUrl, readContainer, validateModelFile } from '@/features/avatars/engine/modelValidation'
import { chooseRenderer, motionProfile } from '@/features/avatars/engine/PerformanceController'
import { timelineFromVisemes, VisemeController } from '@/features/avatars/engine/VisemeController'
import { BreathingController } from '@/features/avatars/engine/BreathingController'
import { estimateGpuMemoryMb } from '@/features/avatars/engine/resources'
import { REQUIRED_MORPH_TARGETS } from '@/features/avatars/rig/blendshapes'
import { useSettingsStore } from '@/stores/settingsStore'
import type { EngineInput } from '@/features/avatars/engine/types'

/**
 * TERAPH 3D ENGINE: pruebas del núcleo en Node, SIN WebGL.
 * El renderizado real (shaders, FPS, sombras) no se puede probar aquí: lo cubren los E2E
 * con Chrome (SwiftShader) y se indica expresamente en PERFORMANCE_REPORT.md.
 */

const FILE = fileURLToPath(new URL('../../public/models/sofia.glb', import.meta.url))
const raw = readFileSync(FILE)
const SOFIA_BUFFER = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer

let sofia: LoadedModel
beforeAll(async () => {
  sofia = await parseModel(SOFIA_BUFFER.slice(0), 'sofia.glb', 'test:sofia')
})

const input = (o: Partial<EngineInput> = {}): EngineInput => ({
  state: 'idle',
  emotion: 'neutral',
  emotionIntensity: 0,
  speech: '',
  mouthOpen: 0,
  reactionId: 0,
  ...o,
})
const FULL = motionProfile('high', false)

function run(c: AvatarController, frames: number, i: EngineInput, dt = 1 / 60) {
  let f = c.update(dt, i, FULL)
  for (let n = 1; n < frames; n++) f = c.update(dt, i, FULL)
  return f
}

/** Malla con morph targets (y opcionalmente huesos) creada a mano: modelo «ajeno». */
function syntheticModel(morphNames: string[], withBones = false) {
  const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  geo.morphAttributes.position = morphNames.map((n) => {
    const a = pos.clone()
    a.name = n
    return a
  })
  const root = new THREE.Group()
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial())
  mesh.updateMorphTargets()
  root.add(mesh)
  if (withBones) {
    const hips = new THREE.Bone()
    hips.name = 'mixamorig:Hips'
    const head = new THREE.Bone()
    head.name = 'mixamorig:Head'
    head.position.y = 1.5
    hips.add(head)
    root.add(hips)
  }
  return root
}

describe('Carga de modelos (AssetManager + validación)', () => {
  it('parsea el GLB de Sofía y calcula estadísticas exactas', () => {
    expect(sofia.stats.morphTargets).toEqual(expect.arrayContaining([...REQUIRED_MORPH_TARGETS]))
    expect(sofia.stats.bones).toEqual(expect.arrayContaining(['Head', 'Neck', 'LeftEye', 'RightEye', 'Jaw']))
    expect(sofia.stats.clips.map((c) => c.name)).toContain('idle_breathe')
    expect(sofia.stats.triangles).toBeGreaterThan(1000)
    expect(sofia.stats.triangles).toBeLessThan(40_000)
    expect(sofia.stats.bytes).toBe(SOFIA_BUFFER.byteLength)
  })

  it('valida un GLB correcto sin errores', () => {
    const r = validateModelFile(SOFIA_BUFFER, 'sofia.glb')
    expect(r.ok).toBe(true)
    expect(r.format).toBe('glb')
    expect(r.summary.joints).toBe(9)
    expect(r.summary.morphTargets).toBeGreaterThan(0) // máximo por primitiva (los 41 se reparten entre mallas)
  })

  it('rechaza modelos inválidos: vacío, truncado, no glTF, versión 1', () => {
    expect(validateModelFile(new ArrayBuffer(4), 'x.glb').errors[0]).toMatch(/vacío/)
    expect(validateModelFile(SOFIA_BUFFER.slice(0, 5000), 'x.glb').errors[0]).toMatch(/truncado/)
    const png = new Uint8Array(64)
    png.set([0x89, 0x50, 0x4e, 0x47])
    expect(validateModelFile(png.buffer, 'foto.png').errors[0]).toMatch(/Formato no reconocido/)
    const v1 = new TextEncoder().encode(JSON.stringify({ asset: { version: '1.0' }, meshes: [{}] })).buffer as ArrayBuffer
    expect(validateModelFile(v1, 'viejo.gltf').errors.join()).toMatch(/glTF 2\.0/)
  })

  it('importación segura: rechaza URIs externas, extensiones sin decodificador y formatos de imagen raros', () => {
    const gltf = (j: object) =>
      new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, meshes: [{ primitives: [] }], ...j }))
        .buffer as ArrayBuffer
    const ext = validateModelFile(gltf({ buffers: [{ uri: 'https://malicioso.example/x.bin', byteLength: 10 }] }), 'a.gltf')
    expect(ext.ok).toBe(false)
    expect(ext.errors.join()).toMatch(/recurso externo/)
    expect(validateModelFile(gltf({ buffers: [{ uri: '../../secreto.bin' }] }), 'a.gltf').ok).toBe(false)
    expect(validateModelFile(gltf({ images: [{ uri: 'javascript:alert(1)' }] }), 'a.gltf').ok).toBe(false)
    expect(validateModelFile(gltf({ images: [{ uri: 'data:image/svg+xml;base64,AAAA' }] }), 'a.gltf').ok).toBe(false)
    expect(validateModelFile(gltf({ extensionsRequired: ['KHR_draco_mesh_compression'] }), 'a.gltf').errors.join()).toMatch(
      /decodificador/,
    )
    expect(validateModelFile(gltf({ extensionsRequired: ['KHR_texture_basisu'] }), 'a.gltf').ok).toBe(false)
    expect(validateModelFile(gltf({ extensionsRequired: ['EXT_meshopt_compression'] }), 'a.gltf').errors).toEqual([]) // meshopt sí
    const ok = validateModelFile(gltf({ buffers: [{ uri: 'data:application/octet-stream;base64,AAAA' }] }), 'a.gltf')
    expect(ok.errors).toEqual([])
  })

  it('limita la complejidad (triángulos estimados desde la cabecera)', () => {
    const big = new TextEncoder().encode(
      JSON.stringify({
        asset: { version: '2.0' },
        accessors: [{ count: 3_000_000 }],
        meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 0 } }] }],
      }),
    ).buffer as ArrayBuffer
    expect(validateModelFile(big, 'big.gltf').errors.join()).toMatch(/Demasiados triángulos/)
  })

  it('el cargador solo resuelve data:, blob: o el propio origen', () => {
    const o = 'http://localhost:5200'
    expect(isAllowedResourceUrl('data:image/png;base64,AAA', o)).toBe(true)
    expect(isAllowedResourceUrl('blob:http://localhost:5200/abc', o)).toBe(true)
    expect(isAllowedResourceUrl('/models/sofia.glb', o)).toBe(true)
    expect(isAllowedResourceUrl('https://cdn.example.com/x.glb', o)).toBe(false)
    expect(isAllowedResourceUrl('file:///C:/x.glb', o)).toBe(false)
    expect(isAllowedResourceUrl('import:abc', o)).toBe(false)
  })

  it('readContainer extrae el JSON del GLB', () => {
    const c = readContainer(SOFIA_BUFFER, 'sofia.glb')
    expect('json' in c && c.json.asset?.version).toBe('2.0')
  })
})

describe('AssetManager: caché, referencias y liberación de GPU', () => {
  afterEach(() => vi.useRealTimers())

  const fakeModel = (key: string) => {
    const scene = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    scene.add(mesh)
    return { key, scene, animations: [], stats: computeModelStats(scene, [], 10) } as LoadedModel
  }

  it('devuelve la misma promesa (Suspense) y carga una sola vez', async () => {
    const loader = vi.fn(async (k: string) => fakeModel(k))
    const m = new AssetManager(loader, 10)
    expect(m.get('a')).toBe(m.get('a'))
    await m.get('a')
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('libera geometrías y materiales cuando nadie usa el modelo (con margen para remontajes)', async () => {
    vi.useFakeTimers()
    const model = fakeModel('a')
    const geo = vi.spyOn((model.scene.children[0] as THREE.Mesh).geometry, 'dispose')
    const m = new AssetManager(async () => model, 100)
    await m.get('a')
    m.acquire('a')
    m.release('a')
    m.acquire('a') // remontaje inmediato (StrictMode, cambio de calidad): no se libera
    vi.advanceTimersByTime(200)
    expect(geo).not.toHaveBeenCalled()
    m.release('a')
    vi.advanceTimersByTime(200)
    expect(geo).toHaveBeenCalledTimes(1)
    expect(m.has('a')).toBe(false)
  })

  it('un fallo de carga NO se reintenta en bucle: queda en caché hasta pedir el reintento', async () => {
    let fail = true
    const loader = vi.fn(async (k: string) => {
      if (fail) throw new Error('404')
      return fakeModel(k)
    })
    const m = new AssetManager(loader)
    const first = m.get('x')
    await expect(first).rejects.toThrow('404')
    expect(m.get('x')).toBe(first) // misma promesa rechazada: React llega al fallback
    expect(loader).toHaveBeenCalledTimes(1)
    fail = false
    m.clearFailed()
    await expect(m.get('x')).resolves.toBeTruthy()
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('un 200 con HTML (ruta inexistente en un servidor SPA) se trata como «no encontrado»', async () => {
    const { fetchModel } = await import('@/features/avatars/engine/AssetManager')
    const fake = (async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })) as typeof fetch
    await expect(fetchModel('/models/nada.glb', 'k', fake)).rejects.toThrow('No se encontró')
  })

  it('estima la memoria de GPU (aproximación etiquetada como tal)', () => {
    expect(estimateGpuMemoryMb(sofia.scene)).toBeGreaterThan(0.5)
  })
})

describe('AvatarController con el modelo de Sofía', () => {
  const make = () => new AvatarController(sofia.scene.clone(true), sofia.animations, SOFIA_DEFINITION)

  it('detecta huesos, papeles de animación y no echa en falta ningún morph', () => {
    const c = make()
    expect(c.info.bones).toMatchObject({ head: 'Head', leftEye: 'LeftEye', jaw: 'Jaw' })
    expect(c.info.missingMorphs).toEqual([])
    expect(c.info.gazeMode).toBe('bones')
    c.dispose()
  })

  it('los estados conversacionales controlan las animaciones (con fundido)', () => {
    const c = make()
    expect(run(c, 30, input()).activeClips).toEqual(['idle_breathe'])
    expect(run(c, 30, input({ state: 'listening' })).activeClips).toContain('listen_lean')
    const thinking = run(c, 60, input({ state: 'thinking' })).activeClips
    expect(thinking).toContain('think_look')
    expect(thinking).not.toContain('listen_lean') // terminado el fundido, nunca dos clips de estado
    expect(run(c, 30, input({ state: 'speaking' })).activeClips.some((n) => n.startsWith('talk_gesture'))).toBe(true)
    expect(run(c, 30, input({ state: 'error' })).activeClips).toContain('concern_settle')
    c.dispose()
  })

  it('las expresiones se interpolan suavemente (sin saltos) hacia el objetivo', () => {
    const c = make()
    const w0 = run(c, 120, input()).weights.mouthSmileLeft ?? 0 // reposo (puede tener una sonrisa leve)
    const i = input({ emotion: 'warmth', emotionIntensity: 1 })
    const w1 = c.update(1 / 60, i, FULL).weights.mouthSmileLeft ?? 0
    const w2 = run(c, 5, i).weights.mouthSmileLeft ?? 0
    const w3 = run(c, 120, i).weights.mouthSmileLeft ?? 0
    expect(w1).toBeGreaterThan(w0)
    expect(w2).toBeGreaterThan(w1)
    expect(w3).toBeGreaterThan(w2)
    expect(w1 - w0).toBeLessThan((w3 - w0) * 0.25) // el primer fotograma no salta al valor final
    c.dispose()
  })

  it('aplica los pesos a las mallas y la boca se mueve al hablar', () => {
    const c = make()
    const speaking = input({ state: 'speaking', speech: 'Hola, vamos a respirar despacio juntas.' })
    let maxViseme = 0
    for (let n = 0; n < 40; n++) maxViseme = Math.max(maxViseme, c.update(1 / 60, speaking, FULL).visemeWeight)
    expect(maxViseme).toBeGreaterThan(0.3)
    expect(c.expression.bindings.some((b) => b.mesh.morphTargetInfluences!.some((v) => v > 0))).toBe(true)
    c.dispose()
  })

  it('cancelación inmediata del habla: la boca se cierra en el siguiente fotograma', () => {
    const c = make()
    const speaking = input({ state: 'speaking', speech: 'Aaaa aaaa aaaa aaaa aaaa aaaa' })
    run(c, 20, speaking)
    c.cancelSpeech()
    const f = c.update(1 / 60, input({ state: 'idle' }), FULL)
    expect(f.viseme).toBeNull()
    const visemeSum = Object.entries(f.weights)
      .filter(([k]) => k.startsWith('viseme_'))
      .reduce((a, [, v]) => a + v, 0)
    expect(visemeSum).toBe(0)
  })

  it('pausa, velocidad y reproducción manual de clips (Studio)', () => {
    const c = make()
    run(c, 10, input())
    expect(c.animation.play('nod_small')).toBe(true)
    expect(c.animation.play('no_existe')).toBe(false)
    c.update(1 / 60, input(), FULL, { paused: true })
    expect(c.animation.mixer.timeScale).toBe(0)
    c.update(1 / 60, input(), FULL, { speed: 2 })
    expect(c.animation.mixer.timeScale).toBe(2)
    c.dispose()
  })

  it('overrides manuales por canal y visema manual', () => {
    const c = make()
    const f = run(c, 120, input(), 1 / 30)
    expect(f.weights.browInnerUp ?? 0).toBeLessThan(0.2)
    const g = (() => {
      let r = c.update(1 / 30, input(), FULL, { morphs: { browInnerUp: 1 }, manualViseme: 'viseme_O' })
      for (let n = 0; n < 60; n++) r = c.update(1 / 30, input(), FULL, { morphs: { browInnerUp: 1 }, manualViseme: 'viseme_O' })
      return r
    })()
    expect(g.weights.browInnerUp).toBeGreaterThan(0.95)
    expect(g.viseme).toBe('viseme_O')
    expect(g.jawOpen).toBeGreaterThan(0.3)
    c.dispose()
  })

  it('reset (recuperación de error) vuelve a pose y cara neutras', () => {
    const c = make()
    const head = c.root.getObjectByName('Head')!
    const rest = head.quaternion.clone()
    run(c, 60, input({ state: 'error', emotion: 'concern', emotionIntensity: 1 }))
    c.reset()
    expect(head.quaternion.angleTo(rest)).toBeLessThan(1e-6)
    expect(c.expression.bindings.every((b) => b.mesh.morphTargetInfluences!.every((v) => v === 0))).toBe(true)
    c.dispose()
  })

  it('tras dispose no hace nada (sin errores ni fugas de acciones)', () => {
    const c = make()
    c.dispose()
    c.dispose()
    expect(c.animation.actions.size).toBe(0)
    expect(c.update(1 / 60, input(), FULL).activeClips).toEqual([])
  })

  it('la mirada se orienta hacia la cámara (el usuario) y nunca supera los límites', () => {
    const c = make()
    const eye = c.root.getObjectByName('LeftEye')!
    run(c, 30, input({ state: 'listening' }))
    const front = eye.quaternion.clone()
    for (let n = 0; n < 30; n++) c.update(1 / 60, input({ state: 'listening' }), FULL, {}, new THREE.Vector3(3, 1.6, 0.5))
    expect(eye.quaternion.angleTo(front)).toBeGreaterThan(0.05)
    expect(eye.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(0.5)
    c.dispose()
  })
})

describe('Modelos con recursos incompletos (cualquier personaje compatible)', () => {
  it('sin morph targets ni huesos ni clips: funciona sin errores y lo informa', () => {
    const c = new AvatarController(syntheticModel([]), [], { bones: {}, animations: {}, expressionMap: {}, visemeMap: {} })
    expect(c.info.missingMorphs).toHaveLength(REQUIRED_MORPH_TARGETS.length)
    expect(c.info.gazeMode).toBe('none')
    expect(() => run(c, 30, input({ state: 'speaking', speech: 'hola', emotion: 'warmth', emotionIntensity: 1 }))).not.toThrow()
    c.dispose()
  })

  it('morph targets con otros nombres se mapean automáticamente y los que faltan se ignoran', () => {
    const root = syntheticModel(['blendShape1.MouthSmile_Left', 'blendShape1.JawOpen', 'unrelated'])
    const c = new AvatarController(root, [], { bones: {}, animations: {}, expressionMap: {}, visemeMap: {} })
    expect(c.expression.available.has('mouthSmileLeft')).toBe(true)
    expect(c.expression.available.has('jawOpen')).toBe(true)
    run(c, 90, input({ emotion: 'warmth', emotionIntensity: 1 }))
    const mesh = c.expression.bindings[0]!.mesh
    expect(mesh.morphTargetInfluences![mesh.morphTargetDictionary!['blendShape1.MouthSmile_Left']!]).toBeGreaterThan(0)
    expect(mesh.morphTargetInfluences![mesh.morphTargetDictionary!['unrelated']!]).toBe(0)
    c.dispose()
  })

  it('huesos tipo Mixamo se detectan; sin huesos de ojos la mirada usa morphs eyeLook', () => {
    const root = syntheticModel(['eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookInRight', 'eyeLookOutRight'], true)
    const c = new AvatarController(root, [], { bones: {}, animations: {}, expressionMap: {}, visemeMap: {} })
    expect(c.info.bones.head).toBe('mixamorig:Head')
    expect(c.info.gazeMode).toBe('morphs')
    c.dispose()
  })

  it('autoBoneMap con varias convenciones', () => {
    expect(autoBoneMap(['mixamorig:Hips', 'mixamorig:Spine1', 'mixamorig:Neck', 'mixamorig:Head'])).toMatchObject({
      head: 'mixamorig:Head',
      neck: 'mixamorig:Neck',
      spine: 'mixamorig:Spine1',
    })
    expect(autoBoneMap(['root', 'head', 'eye.L', 'eye.R', 'jaw'])).toMatchObject({
      head: 'head',
      leftEye: 'eye.L',
      rightEye: 'eye.R',
      jaw: 'jaw',
    })
    expect(autoMorphMap(['mouthSmileLeft'], ['MOUTH_SMILE_LEFT'])).toEqual({ mouthSmileLeft: 'MOUTH_SMILE_LEFT' })
  })

  it('respiración procedural cuando el modelo no trae clip de respiración', () => {
    const b = new BreathingController()
    let max = 0
    for (let n = 0; n < 300; n++) max = Math.max(max, Math.abs(b.update(1 / 60, true).chest))
    expect(max).toBeGreaterThan(0.01)
    expect(b.update(1 / 60, false)).toEqual({ phase: 0, chest: 0, spine: 0 })
  })
})

describe('Animación: papeles y máquina de estados (puro)', () => {
  it('deduce papeles a partir de los nombres de los clips', () => {
    const r = inferAnimationRoles(['Idle', 'Listening', 'Thinking_Loop', 'Talk_01', 'Talk_02', 'Nod', 'Sad'])
    expect(r).toMatchObject({ base: 'Idle', listen: 'Listening', think: 'Thinking_Loop', nod: 'Nod', error: 'Sad' })
    expect(r.talk).toEqual(['Talk_01', 'Talk_02'])
    expect(stateClip(r, 'speaking', 1)).toBe('Talk_02')
    expect(stateClip({}, 'listening')).toBeNull()
  })
})

describe('Visemas: texto, secuencias temporizadas y manual', () => {
  it('reproduce una secuencia temporizada y vuelve a silencio', () => {
    const v = new VisemeController()
    v.playTimeline([
      { viseme: 'viseme_aa', start: 0, end: 0.2 },
      { viseme: 'viseme_O', start: 0.2, end: 0.4 },
    ])
    expect(v.update(0.1, { speaking: false, enabled: true })).toMatchObject({ viseme: 'viseme_aa', source: 'timeline' })
    expect(v.update(0.2, { speaking: false, enabled: true }).viseme).toBe('viseme_O')
    expect(v.update(0.5, { speaking: false, enabled: true }).weight).toBe(0)
    expect(v.hasTimeline).toBe(false)
  })

  it('el manual tiene prioridad y la articulación escala peso y mandíbula', () => {
    const v = new VisemeController()
    v.setManual('viseme_aa')
    const full = v.update(0.016, { speaking: true, enabled: true, articulation: 1 })
    const half = v.update(0.016, { speaking: true, enabled: true, articulation: 0.5 })
    expect(full.source).toBe('manual')
    expect(half.weight).toBeCloseTo(full.weight / 2)
    expect(half.jaw).toBeCloseTo(full.jaw / 2)
    v.setManual('no_es_un_visema')
    expect(v.update(0.016, { speaking: false, enabled: true }).source).toBe('none')
  })

  it('timelineFromVisemes genera eventos contiguos', () => {
    const t = timelineFromVisemes(['viseme_aa', 'viseme_E'], 0.1)
    expect(t).toEqual([
      { viseme: 'viseme_aa', start: 0, end: 0.1 },
      { viseme: 'viseme_E', start: 0.1, end: 0.2 },
    ])
  })
})

describe('Cámara, luz, mirada y rendimiento (puro)', () => {
  const b: ModelBounds = { minY: 0, maxY: 1.75, eyeY: 1.63, centerX: 0, centerZ: 0, width: 0.46 }
  const dist = (p: ReturnType<typeof computeCameraPose>) => Math.hypot(p.position[0] - p.target[0], p.position[2] - p.target[2])

  it('los encuadres van de más cerca a más lejos', () => {
    const d = (['closeup', 'medium', 'american', 'full'] as const).map((k) => dist(computeCameraPose(k, b)))
    expect(d).toEqual([...d].sort((x, y) => x - y))
    expect(Object.keys(CAMERA_PRESETS)).toHaveLength(4)
  })

  it('rotación de inspección, zoom y formato vertical (móvil)', () => {
    const side = computeCameraPose('medium', b, { orbitYaw: 90 })
    expect(side.position[0]).toBeGreaterThan(0.5)
    expect(Math.abs(side.position[2])).toBeLessThan(0.01)
    expect(dist(computeCameraPose('medium', b, { zoom: 0.5 }))).toBeLessThan(dist(computeCameraPose('medium', b)))
    expect(dist(computeCameraPose('closeup', b, { aspect: 0.3 }))).toBeGreaterThan(
      dist(computeCameraPose('closeup', b, { aspect: 1.8 })),
    )
  })

  it('con escenario, los planos abiertos llegan al suelo aunque el modelo sea un busto', () => {
    const bust: ModelBounds = { ...b, minY: 0.48, eyeY: 1.18, maxY: 1.3 }
    const full = computeCameraPose('full', bust)
    const withFloor = computeCameraPose('full', bust, { groundY: 0 })
    expect(dist(withFloor)).toBeGreaterThan(dist(full) * 1.3)
    expect(withFloor.target[1]).toBeLessThan(full.target[1])
  })

  it('mide el modelo de Sofía (altura de los ojos)', () => {
    const m = measureBounds(sofia.scene)
    expect(m.eyeY).toBeGreaterThan(1.55)
    expect(m.eyeY).toBeLessThan(1.7)
  })

  it('iluminación: Low sin contraluz ni sombras; exposición acotada', () => {
    const low = resolveLighting('calm', 'low')
    expect(low.rim.intensity).toBe(0)
    expect(low.shadows.enabled).toBe(false)
    expect(resolveLighting('calm', 'high').shadows).toMatchObject({ enabled: true, soft: true, mapSize: 1024 })
    expect(resolveLighting('calm', 'medium').shadows).toMatchObject({ enabled: true, soft: false, mapSize: 512 })
    expect(resolveLighting('studio', 'high', { exposure: 99 }).exposure).toBe(2.5)
  })

  it('mirada: mezcla con el usuario limitada; morphs para modelos sin huesos de ojos', () => {
    const g = combineGaze({ yaw: 0, pitch: 0 }, { yaw: 5, pitch: -5 }, 1)
    expect(g.yaw).toBeLessThanOrEqual(0.35)
    expect(g.pitch).toBeGreaterThanOrEqual(-0.28)
    expect(gazeToMorphs({ yaw: 0.35, pitch: 0 }).eyeLookOutLeft).toBeCloseTo(1)
  })

  it('selección de renderizador: auto / 3D / SVG', () => {
    expect(chooseRenderer('auto', { webgl: 'webgl2', cores: 8 })).toBe('three')
    expect(chooseRenderer('auto', { webgl: 'webgl2', cores: 2 })).toBe('svg')
    expect(chooseRenderer('three', { webgl: 'webgl' })).toBe('three')
    expect(chooseRenderer('three', { webgl: null })).toBe('svg')
    expect(chooseRenderer('svg', { webgl: 'webgl2' })).toBe('svg')
  })
})

describe('Registro de avatares', () => {
  it('Sofía está registrada, es válida y provisional', () => {
    expect(getAvatarDefinition('sofia')).toBe(SOFIA_DEFINITION)
    expect(validateDefinition(SOFIA_DEFINITION)).toEqual([])
    expect(SOFIA_DEFINITION.status).toBe('placeholder')
    expect(getAvatarDefinition('adrian')).toBeUndefined() // los otros cinco siguen en SVG
    // sofia.glb (V2) queda como respaldo; la V3 se valida en sofiaV3.test.ts.
    expect(getAvatarDefinition('sofia-v2')?.model.sizeBytes).toBe(SOFIA_BUFFER.byteLength)
  })
  it('la calidad se limita a la máxima del avatar y las importaciones no tocan el registro', () => {
    expect(capQuality('high', { quality: { default: 'medium', max: 'medium' } })).toBe('medium')
    const d = importedDefinition('import:x', 'x.glb', 'import:x', 'glb', 10)
    expect(d.status).toBe('imported')
    expect(getAvatarDefinition('import:x')).toBeUndefined()
  })
})

describe('Configuración: elección del avatar', () => {
  it('migra «avatar 3D desactivado» (v2) a «2D» y el resto a «automático»', () => {
    const migrate = useSettingsStore.persist.getOptions().migrate!
    expect(migrate({ avatar3D: false, theme: 'dark' }, 2)).toMatchObject({ avatarRenderer: 'svg', theme: 'dark' })
    expect(migrate({ avatar3D: true }, 2)).not.toHaveProperty('avatarRenderer')
    expect(useSettingsStore.getState().avatarRenderer).toBe('auto')
  })
})
