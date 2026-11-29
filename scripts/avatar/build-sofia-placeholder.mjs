/**
 * TERAPH · Generador del modelo PROVISIONAL de Sofía (GLB).
 *
 * ⚠️ No es el diseño artístico definitivo. Es un personaje procedural, creado
 * íntegramente por código (sin recursos de terceros), para validar el motor 3D:
 * carga de GLB, esqueleto con skinning, 41 morph targets (ARKit + visemas),
 * clips de animación y caída al SVG. Ver AVATAR_ASSET_REPORT.md.
 *
 * Uso:  npm run avatar:build   →  public/models/sofia.glb
 * Licencia: original de TERAPH (generado por este script).
 */
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// GLTFExporter usa FileReader (API de navegador). Sustituto mínimo para Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf
      this.onload?.({ target: this })
      this.onloadend?.({ target: this })
    })
  }
}

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../public/models/sofia.glb')

/* ───────────── Paleta (AVATAR_SPECIFICATION §2) ───────────── */
const C = {
  skin: '#f1c9a8',
  skinShade: '#dda987',
  hair: '#4a2f27',
  hairLight: '#5c3b30',
  eyeWhite: '#fbfaf8',
  iris: '#3b2a22',
  pupil: '#0d0a0a',
  lash: '#2e1d18',
  lips: '#b8676a',
  mouthIn: '#5a2a2f',
  cardigan: '#e9e2f7',
  top: '#9384f0',
  blush: '#ff8a8a',
  gold: '#e9d9a6',
}
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...opts })

/* ───────────── Utilidades de morph targets ───────────── */
/** Crea un morph target aplicando `fn(x, y, z) → [x, y, z]` a cada vértice de la base. */
function addMorph(mesh, name, fn) {
  const geo = mesh.geometry
  const base = geo.attributes.position
  const arr = new Float32Array(base.count * 3)
  for (let i = 0; i < base.count; i++) {
    const [x, y, z] = fn(base.getX(i), base.getY(i), base.getZ(i), i)
    arr[i * 3] = x
    arr[i * 3 + 1] = y
    arr[i * 3 + 2] = z
  }
  geo.morphAttributes.position ??= []
  const attr = new THREE.Float32BufferAttribute(arr, 3)
  attr.name = name // updateMorphTargets() reconstruye el diccionario a partir de este nombre
  geo.morphAttributes.position.push(attr)
  mesh.morphTargetDictionary ??= {}
  mesh.morphTargetDictionary[name] = geo.morphAttributes.position.length - 1
}
function finalizeMorphs(mesh) {
  mesh.updateMorphTargets()
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/* ───────────── Esqueleto ───────────── */
function bone(name, y, parent, x = 0, z = 0) {
  const b = new THREE.Bone()
  b.name = name
  b.position.set(x, y, z)
  parent?.add(b)
  return b
}
// Alturas absolutas (m): Hips 0.95 · Spine 1.05 · Spine1 1.18 · Spine2 1.30 · Neck 1.45 · Head 1.53
const hips = bone('Hips', 0.95)
const spine = bone('Spine', 0.1, hips)
const spine1 = bone('Spine1', 0.13, spine)
const spine2 = bone('Spine2', 0.12, spine1)
const neck = bone('Neck', 0.15, spine2)
const head = bone('Head', 0.055, neck)
const HEAD_CENTER = new THREE.Vector3(0, 0.11, 0.005) // centro de la cabeza respecto al hueso Head
const leftEye = bone('LeftEye', 0, head, 0.036, 0) // izquierda DEL PERSONAJE = +X
leftEye.position.set(0.038, HEAD_CENTER.y + 0.012, HEAD_CENTER.z + 0.077)
const rightEye = bone('RightEye', 0, head)
rightEye.position.set(-0.038, HEAD_CENTER.y + 0.012, HEAD_CENTER.z + 0.077)
const jaw = bone('Jaw', 0, head)
jaw.position.set(0, HEAD_CENTER.y - 0.03, HEAD_CENTER.z + 0.02)
const bones = [hips, spine, spine1, spine2, neck, head, leftEye, rightEye, jaw]

const root = new THREE.Group()
root.name = 'Sofia_Placeholder'
root.add(hips)
hips.updateMatrixWorld(true)

/* ───────────── Torso (SkinnedMesh) ───────────── */
function buildTorso() {
  const profile = [
    [0.0, 0.93],
    [0.15, 0.93],
    [0.168, 1.02],
    [0.18, 1.12],
    [0.186, 1.22],
    [0.183, 1.3],
    [0.17, 1.36],
    [0.135, 1.405],
    [0.08, 1.435],
    [0.05, 1.45],
    [0.0, 1.455],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(profile, 64)
  const pos = geo.attributes.position
  const colors = []
  const cTop = new THREE.Color(C.top)
  const cCard = new THREE.Color(C.cardigan)
  const cEdge = new THREE.Color('#c4b6ee')
  const skinIndex = []
  const skinWeight = []
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    const y = pos.getY(i)
    let z = pos.getZ(i)
    // hombros más anchos, pecho más plano
    const shoulder = smooth(1.2, 1.36, y) * (1 - smooth(1.36, 1.44, y))
    x *= 1.18 + shoulder * 0.12
    z *= 0.68
    pos.setXYZ(i, x, y, z)
    // cárdigan abierto en V sobre el top lavanda (color por vértice)
    const vWidth = Math.max(0, (y - 1.1) * 0.45)
    const inV = z > 0 && Math.abs(x) < vWidth && y < 1.44
    const onEdge = z > 0 && Math.abs(Math.abs(x) - vWidth) < 0.02 && y > 1.1 && y < 1.44
    const c = inV ? cTop : onEdge ? cEdge : cCard
    colors.push(c.r, c.g, c.b)
    // pesos: Spine1 (abajo) → Spine2 (pecho) → Neck (base del cuello)
    const wNeck = smooth(1.38, 1.45, y)
    const wSpine2 = smooth(1.15, 1.3, y) * (1 - wNeck)
    const wSpine1 = 1 - wSpine2 - wNeck
    skinIndex.push(2, 3, 4, 0) // índices en `bones`: Spine1=2, Spine2=3, Neck=4
    skinWeight.push(wSpine1, wSpine2, wNeck, 0)
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4))
  geo.computeVertexNormals()
  const mesh = new THREE.SkinnedMesh(geo, mat('#ffffff', { vertexColors: true, roughness: 0.85 }))
  mesh.name = 'Torso'
  return mesh
}
const torso = buildTorso()
root.add(torso)
torso.bind(new THREE.Skeleton(bones))

/* ───────────── Cuello y colgante (rígidos) ───────────── */
const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.046, 0.12, 32), mat(C.skinShade, { roughness: 0.55 }))
neckMesh.name = 'Neck_Skin'
neckMesh.position.set(0, 0.05, 0.005)
neck.add(neckMesh)

const chain = new THREE.Mesh(
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.045, 0.13, 0.03),
      new THREE.Vector3(-0.02, 0.07, 0.075),
      new THREE.Vector3(0, 0.055, 0.082),
      new THREE.Vector3(0.02, 0.07, 0.075),
      new THREE.Vector3(0.045, 0.13, 0.03),
    ]),
    32,
    0.0012,
    6,
  ),
  mat(C.gold, { metalness: 0.6, roughness: 0.35 }),
)
chain.name = 'Pendant_Chain'
spine2.add(chain)
const gem = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), mat(C.top, { metalness: 0.2, roughness: 0.25 }))
gem.name = 'Pendant_Gem'
gem.position.set(0, 0.048, 0.085)
spine2.add(gem)

/* ───────────── Cabeza ───────────── */
const headGroup = new THREE.Group()
headGroup.name = 'HeadGeo'
headGroup.position.copy(HEAD_CENTER)
head.add(headGroup)

function buildSkull() {
  const geo = new THREE.SphereGeometry(0.1, 64, 48)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.93
    let y = p.getY(i) * 1.14
    let z = p.getZ(i) * 0.98
    if (y < 0) {
      const t = Math.pow(-y / 0.114, 1.6)
      x *= 1 - 0.3 * t // mandíbula y barbilla más estrechas
      z = z * (1 - 0.12 * t) + (z > 0 ? 0.008 * t : 0)
    }
    if (z > 0.05 && Math.abs(x) < 0.05 && y < 0.03 && y > -0.03) z += 0.002 // leve volumen central
    p.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, mat(C.skin, { roughness: 0.55 }))
  m.name = 'Head_Skin'
  return m
}
headGroup.add(buildSkull())

for (const side of [1, -1]) {
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), mat(C.skinShade, { roughness: 0.6 }))
  ear.name = side > 0 ? 'Ear_L' : 'Ear_R'
  ear.scale.set(0.55, 1, 0.8)
  ear.position.set(side * 0.092, 0.0, -0.005)
  headGroup.add(ear)
}
const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 20, 14), mat('#e8b996', { roughness: 0.55 }))
nose.name = 'Nose'
nose.scale.set(0.9, 1.25, 1)
nose.position.set(0, -0.014, 0.093)
headGroup.add(nose)

/* ───────────── Ojos (hijos de los huesos LeftEye / RightEye) ───────────── */
function buildEye(boneNode, label) {
  const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0174, 24, 18), mat(C.eyeWhite, { roughness: 0.3 }))
  eyeball.name = `Eyeball_${label}`
  boneNode.add(eyeball)
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0099, 24, 12), mat(C.iris, { roughness: 0.4 }))
  iris.name = `Iris_${label}`
  iris.scale.set(1, 1, 0.35)
  iris.position.set(0, 0, 0.0154)
  boneNode.add(iris)
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.005, 16, 10), mat(C.pupil, { roughness: 0.2 }))
  pupil.name = `Pupil_${label}`
  pupil.scale.set(1, 1, 0.3)
  pupil.position.set(0, 0, 0.0176)
  boneNode.add(pupil)
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.0019, 8, 6),
    mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.1 }),
  )
  glint.name = `Glint_${label}`
  glint.position.set(0.0034, 0.0036, 0.0183)
  boneNode.add(glint)
}
buildEye(leftEye, 'L')
buildEye(rightEye, 'R')

/**
 * Párpado: casquete esférico. Los morph targets cambian el ángulo de cobertura
 * con el mismo número de vértices (requisito de los morph targets).
 */
function lidPositions(r, theta, segs, rings, upper) {
  const out = []
  for (let j = 0; j <= rings; j++) {
    const phi = (j / rings) * theta
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2
      const x = r * Math.sin(phi) * Math.cos(a)
      const z = r * Math.sin(phi) * Math.sin(a)
      const y = r * Math.cos(phi) * (upper ? 1 : -1)
      out.push([x, y, z])
    }
  }
  return out
}
function lidGeometry(r, theta, segs, rings, upper, edgeColor, baseColor) {
  const pts = lidPositions(r, theta, segs, rings, upper)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3))
  const idx = []
  for (let j = 0; j < rings; j++)
    for (let k = 0; k < segs; k++) {
      const a = j * (segs + 1) + k
      const b = a + segs + 1
      if (upper) idx.push(a, b, a + 1, b, b + 1, a + 1)
      else idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  geo.setIndex(idx)
  const colors = []
  const ce = new THREE.Color(edgeColor)
  const cb = new THREE.Color(baseColor)
  for (let j = 0; j <= rings; j++)
    for (let k = 0; k <= segs; k++) {
      const c = j >= rings - 1 ? ce : cb // pestaña oscura en el borde del párpado
      colors.push(c.r, c.g, c.b)
    }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
const LID_R = 0.019
const SEGS = 24
const RINGS = 8
for (const [label, eyeBone] of [
  ['L', leftEye],
  ['R', rightEye],
]) {
  const sideName = label === 'L' ? 'Left' : 'Right'
  // superior: abierto = 1,05 rad; parpadeo = 2,2 rad (cubre el iris); muy abierto = 0,8 rad
  const upper = new THREE.Mesh(
    lidGeometry(LID_R, 1.05, SEGS, RINGS, true, C.lash, C.skinShade),
    mat('#ffffff', { vertexColors: true, roughness: 0.6 }),
  )
  upper.name = `Lid_Upper_${label}`
  const blink = lidPositions(LID_R, 2.25, SEGS, RINGS, true)
  const wide = lidPositions(LID_R, 0.78, SEGS, RINGS, true)
  const squintUp = lidPositions(LID_R, 1.3, SEGS, RINGS, true)
  addMorph(upper, `eyeBlink${sideName}`, (_x, _y, _z, i) => blink[i])
  addMorph(upper, `eyeWide${sideName}`, (_x, _y, _z, i) => wide[i])
  addMorph(upper, `eyeSquint${sideName}`, (_x, _y, _z, i) => squintUp[i])
  finalizeMorphs(upper)
  eyeBone.add(upper)
  // inferior: casi oculto; «ojos que sonríen» lo suben
  const lower = new THREE.Mesh(
    lidGeometry(LID_R * 0.99, 0.55, SEGS, RINGS, false, C.skinShade, C.skinShade),
    mat(C.skinShade, { roughness: 0.6 }),
  )
  lower.name = `Lid_Lower_${label}`
  const lowerSquint = lidPositions(LID_R * 0.99, 1.25, SEGS, RINGS, false)
  addMorph(lower, `eyeSquint${sideName}`, (_x, _y, _z, i) => lowerSquint[i])
  addMorph(lower, `cheekSquint${sideName}`, (_x, _y, _z, i) => lidPositions(LID_R * 0.99, 0.95, SEGS, RINGS, false)[i])
  finalizeMorphs(lower)
  eyeBone.add(lower)
}

/* La mirada se mueve con los huesos de los ojos, pero también se declaran los blendshapes
   ARKit de mirada (requisito del modelo definitivo) sobre los iris, como desplazamiento. */
for (const label of ['L', 'R']) {
  const sideName = label === 'L' ? 'Left' : 'Right'
  const eyeBone = label === 'L' ? leftEye : rightEye
  const iris = eyeBone.getObjectByName(`Iris_${label}`)
  const inward = label === 'L' ? -1 : 1 // «In» = hacia la nariz
  const shift = (dx, dy) => (x, y, z) => [x + dx, y + dy, z]
  addMorph(iris, `eyeLookUp${sideName}`, shift(0, 0.006))
  addMorph(iris, `eyeLookDown${sideName}`, shift(0, -0.006))
  addMorph(iris, `eyeLookIn${sideName}`, shift(inward * 0.005, 0))
  addMorph(iris, `eyeLookOut${sideName}`, shift(-inward * 0.005, 0))
  finalizeMorphs(iris)
}

/* ───────────── Cejas ───────────── */
for (const side of [1, -1]) {
  const sideName = side > 0 ? 'Left' : 'Right'
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.016, 0.04, 0.094),
    new THREE.Vector3(side * 0.034, 0.047, 0.092),
    new THREE.Vector3(side * 0.054, 0.043, 0.082),
  ])
  const brow = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0028, 6), mat(C.hair, { roughness: 0.8 }))
  brow.name = `Brow_${side > 0 ? 'L' : 'R'}`
  brow.scale.set(1, 0.7, 1)
  const inner = (x) => 1 - smooth(0.016, 0.054, Math.abs(x)) // 1 en el extremo interior
  addMorph(brow, 'browInnerUp', (x, y, z) => [x, y + 0.009 * inner(x), z])
  addMorph(brow, `browDown${sideName}`, (x, y, z) => [x, y - 0.006 - 0.004 * inner(x), z])
  addMorph(brow, `browOuterUp${sideName}`, (x, y, z) => [x, y + 0.008 * (1 - inner(x)), z])
  finalizeMorphs(brow)
  headGroup.add(brow)
}

/* ───────────── Mejillas (rubor) ───────────── */
for (const side of [1, -1]) {
  const sideName = side > 0 ? 'Left' : 'Right'
  const cheek = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 24),
    mat(C.blush, { transparent: true, opacity: 0.16, roughness: 0.9, depthWrite: false }),
  )
  cheek.name = `Cheek_${side > 0 ? 'L' : 'R'}`
  cheek.position.set(side * 0.05, -0.022, 0.087)
  cheek.rotation.y = side * 0.55
  cheek.scale.set(1.3, 0.8, 1)
  addMorph(cheek, `cheekSquint${sideName}`, (x, y, z) => [x * 1.15, y * 1.1 + 0.004, z])
  finalizeMorphs(cheek)
  headGroup.add(cheek)
}

/* ───────────── Boca: labios + interior, con sonrisa, mandíbula y 15 visemas ───────────── */
const MOUTH = new THREE.Vector3(0, -0.048, 0.094)
/** Parámetros por visema: apertura (m), ancho relativo, adelantamiento (m), labios apretados. */
const VISEME_SHAPES = {
  viseme_sil: { open: 0, width: 1, fwd: 0, press: 0 },
  viseme_PP: { open: 0, width: 0.96, fwd: 0.001, press: 1 },
  viseme_FF: { open: 0.003, width: 1, fwd: -0.002, press: 0.4 },
  viseme_TH: { open: 0.005, width: 1, fwd: 0, press: 0 },
  viseme_DD: { open: 0.006, width: 1.02, fwd: 0, press: 0 },
  viseme_kk: { open: 0.007, width: 1, fwd: 0, press: 0 },
  viseme_CH: { open: 0.005, width: 0.84, fwd: 0.004, press: 0 },
  viseme_SS: { open: 0.003, width: 1.08, fwd: 0, press: 0 },
  viseme_nn: { open: 0.004, width: 1, fwd: 0, press: 0 },
  viseme_RR: { open: 0.005, width: 0.9, fwd: 0.002, press: 0 },
  viseme_aa: { open: 0.016, width: 1.05, fwd: 0, press: 0 },
  viseme_E: { open: 0.009, width: 1.12, fwd: 0, press: 0 },
  viseme_I: { open: 0.006, width: 1.16, fwd: 0, press: 0 },
  viseme_O: { open: 0.012, width: 0.78, fwd: 0.004, press: 0 },
  viseme_U: { open: 0.006, width: 0.68, fwd: 0.006, press: 0 },
}
const HALF_W = 0.021
/**
 * Deformación de la boca. `part` decide qué se mueve al abrir:
 * - 'lower' (labio inferior): baja entero con la mandíbula.
 * - 'upper' (labio superior y dientes): sube ligeramente.
 * - 'inner' (interior oscuro): su mitad inferior acompaña al labio inferior.
 */
function mouthTransform(
  x,
  y,
  z,
  { open = 0, width = 1, fwd = 0, press = 0, smileL = 0, smileR = 0, frownL = 0, frownR = 0 },
  part = 'inner',
) {
  const xn = Math.max(-1, Math.min(1, x / HALF_W))
  const lower = part === 'lower' || (part === 'inner' && y < -0.0005)
  let nx = x * width
  let ny = y
  if (lower) ny -= open * (1 - 0.55 * xn * xn)
  else ny += open * 0.15 * (1 - xn * xn)
  ny *= 1 - 0.55 * press
  const corner = xn * xn
  if (xn > 0) ny += 0.006 * corner * smileL - 0.005 * corner * frownL
  else ny += 0.006 * corner * smileR - 0.005 * corner * frownR
  if (xn > 0) nx += 0.003 * corner * smileL
  else nx -= 0.003 * corner * smileR
  const nz = z + fwd * (1 - 0.6 * corner)
  return [nx, ny, nz]
}
function addMouthMorphs(mesh, part) {
  const t = (shape) => (x, y, z) => mouthTransform(x, y, z, shape, part)
  addMorph(mesh, 'jawOpen', t({ open: 0.018 }))
  addMorph(mesh, 'mouthSmileLeft', t({ smileL: 1 }))
  addMorph(mesh, 'mouthSmileRight', t({ smileR: 1 }))
  addMorph(mesh, 'mouthFrownLeft', t({ frownL: 1 }))
  addMorph(mesh, 'mouthFrownRight', t({ frownR: 1 }))
  for (const [name, shape] of Object.entries(VISEME_SHAPES)) addMorph(mesh, name, t(shape))
  finalizeMorphs(mesh)
}
// Interior (oscuro): elipse fina detrás de los labios; solo se ve al abrir la boca
const inner = new THREE.Mesh(new THREE.CircleGeometry(HALF_W * 0.85, 32), mat(C.mouthIn, { roughness: 0.9 }))
inner.geometry.scale(1, 0.12, 1)
inner.name = 'Mouth_Inner'
inner.position.copy(MOUTH).add(new THREE.Vector3(0, 0, -0.0035))
addMouthMorphs(inner, 'inner')
headGroup.add(inner)
// Dientes superiores: se intuyen al abrir (visemas aa, E, I…)
const teethGeo = new THREE.BoxGeometry(HALF_W * 1.1, 0.0035, 0.002)
teethGeo.translate(0, -0.0014, 0)
const teeth = new THREE.Mesh(teethGeo, mat('#f4efe9', { roughness: 0.35 }))
teeth.name = 'Teeth_Upper'
teeth.position.copy(MOUTH).add(new THREE.Vector3(0, 0, -0.0028))
addMouthMorphs(teeth, 'upper')
headGroup.add(teeth)
// Labios: dos medias elipses que se tocan en reposo (boca cerrada) y se separan al abrir
function halfLip(upper) {
  const geo = new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, upper ? 0 : Math.PI / 2, Math.PI / 2)
  geo.scale(HALF_W * (upper ? 0.92 : 0.86), upper ? 0.0058 : 0.0068, upper ? 0.0062 : 0.0068)
  const m = new THREE.Mesh(geo, mat(upper ? '#ad5f63' : C.lips, { roughness: 0.42 }))
  m.name = upper ? 'Lip_Upper' : 'Lip_Lower'
  m.position.copy(MOUTH)
  addMouthMorphs(m, upper ? 'upper' : 'lower')
  return m
}
headGroup.add(halfLip(true), halfLip(false))

/* ───────────── Pelo largo ondulado ───────────── */
function buildHairCap() {
  const geo = new THREE.SphereGeometry(0.108, 48, 24, 0, Math.PI * 2, 0, 1.45)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.97
    let y = p.getY(i) * 1.16 + 0.01
    let z = p.getZ(i) * 1.02 - 0.004
    // Nacimiento del pelo: frente despejada (por encima de cejas y ojos), con raya
    // lateral y un mechón que cae algo más por el lado izquierdo del personaje.
    if (z > 0.0) {
      const front = smooth(0.0, 0.06, z)
      const hairline = 0.07 - 0.02 * smooth(0.035, 0.09, Math.abs(x)) - 0.012 * smooth(0.0, 0.06, x)
      y = y + (Math.max(y, hairline) - y) * front
    }
    p.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, mat(C.hair, { roughness: 0.75, side: THREE.DoubleSide }))
  m.name = 'Hair_Cap'
  return m
}
function buildHairBack() {
  const pts = [
    [0.108, 0.07],
    [0.118, 0.0],
    [0.125, -0.08],
    [0.13, -0.16],
    [0.135, -0.24],
    [0.13, -0.3],
    [0.118, -0.33],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const opening = Math.PI * 0.36 // hueco frontal para la cara
  const geo = new THREE.LatheGeometry(pts, 64, opening, Math.PI * 2 - opening * 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const ang = Math.atan2(x, z)
    const wave = 1 + 0.045 * Math.sin(y * 55 + ang * 4) * smooth(0.0, -0.15, y)
    p.setXYZ(i, x * wave * 0.98, y, z * wave - 0.012)
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, mat(C.hair, { roughness: 0.8, side: THREE.DoubleSide }))
  m.name = 'Hair_Back'
  return m
}
function buildHairStrand(side) {
  const pts = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    pts.push(
      new THREE.Vector3(
        side * (0.088 + 0.02 * t + 0.008 * Math.sin(t * 9)),
        0.06 - 0.3 * t,
        0.045 - 0.02 * t + 0.006 * Math.cos(t * 7),
      ),
    )
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.017, 10)
  // afinar las puntas
  const p = geo.attributes.position
  const center = new THREE.Vector3()
  const curve = new THREE.CatmullRomCurve3(pts)
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 11)
    const t = ring / 40
    curve.getPoint(t, center)
    const k = 1 - 0.6 * smooth(0.6, 1, t)
    p.setXYZ(
      i,
      center.x + (p.getX(i) - center.x) * k,
      center.y + (p.getY(i) - center.y) * k,
      center.z + (p.getZ(i) - center.z) * k,
    )
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, mat(side > 0 ? C.hair : C.hairLight, { roughness: 0.8 }))
  m.name = side > 0 ? 'Hair_Strand_L' : 'Hair_Strand_R'
  return m
}
headGroup.add(buildHairCap(), buildHairBack(), buildHairStrand(1), buildHairStrand(-1))

/* ───────────── Animaciones (AVATAR_SPECIFICATION §6) ───────────── */
const deg = THREE.MathUtils.degToRad
function rotTrack(boneName, times, eulers) {
  const values = []
  for (const [x, y, z] of eulers)
    values.push(...new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(x), deg(y), deg(z))).toArray())
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values)
}
function posTrack(b, times, offsets) {
  const values = []
  for (const [dx, dy, dz] of offsets) values.push(b.position.x + dx, b.position.y + dy, b.position.z + dz)
  return new THREE.VectorKeyframeTrack(`${b.name}.position`, times, values)
}
const clips = [
  new THREE.AnimationClip('idle_breathe', 5, [
    posTrack(
      spine2,
      [0, 2.5, 5],
      [
        [0, 0, 0],
        [0, 0.0025, 0.001],
        [0, 0, 0],
      ],
    ),
    rotTrack(
      'Spine1',
      [0, 2.5, 5],
      [
        [0, 0, 0],
        [-0.8, 0, 0],
        [0, 0, 0],
      ],
    ),
    rotTrack(
      'Head',
      [0, 1.7, 3.4, 5],
      [
        [0, 0, 0],
        [0.4, 1.2, 0.3],
        [-0.3, -0.8, -0.2],
        [0, 0, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('listen_lean', 2, [
    rotTrack(
      'Spine',
      [0, 1, 2],
      [
        [3, 0, 0],
        [4, 0, 0],
        [3, 0, 0],
      ],
    ),
    rotTrack(
      'Neck',
      [0, 1, 2],
      [
        [2, 0, 3],
        [2.5, 0, 3.5],
        [2, 0, 3],
      ],
    ),
  ]),
  new THREE.AnimationClip('think_look', 2.6, [
    rotTrack(
      'Head',
      [0, 1.3, 2.6],
      [
        [-5, 6, -1],
        [-6, 7, -1.5],
        [-5, 6, -1],
      ],
    ),
    rotTrack(
      'Spine2',
      [0, 1.3, 2.6],
      [
        [0, 2, 0],
        [0, 2.5, 0],
        [0, 2, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('talk_gesture_a', 3, [
    rotTrack(
      'Head',
      [0, 0.75, 1.5, 2.25, 3],
      [
        [0, 0, 0],
        [2.5, -1, 0.5],
        [0, 0.5, 0],
        [1.5, 1, -0.5],
        [0, 0, 0],
      ],
    ),
    rotTrack(
      'Spine2',
      [0, 1.5, 3],
      [
        [0, -1.5, 0],
        [0, 1.5, 0],
        [0, -1.5, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('talk_gesture_b', 2.4, [
    rotTrack(
      'Head',
      [0, 0.6, 1.2, 1.8, 2.4],
      [
        [0, 0, 0],
        [-1.5, 1.5, 1],
        [1.5, 0, 0],
        [0, -1.5, -1],
        [0, 0, 0],
      ],
    ),
    rotTrack(
      'Spine1',
      [0, 1.2, 2.4],
      [
        [0, 0, 0],
        [1, 0, 0.6],
        [0, 0, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('talk_gesture_c', 3.6, [
    rotTrack(
      'Neck',
      [0, 1.2, 2.4, 3.6],
      [
        [0, 0, 0],
        [1, 2, 1.5],
        [1, -2, -1],
        [0, 0, 0],
      ],
    ),
    rotTrack(
      'Spine2',
      [0, 1.8, 3.6],
      [
        [0, 1, 0],
        [0.8, -1, 0],
        [0, 1, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('nod_small', 0.9, [
    rotTrack(
      'Head',
      [0, 0.3, 0.6, 0.9],
      [
        [0, 0, 0],
        [8, 0, 0],
        [-2, 0, 0],
        [0, 0, 0],
      ],
    ),
  ]),
  new THREE.AnimationClip('concern_settle', 1.2, [
    rotTrack(
      'Spine',
      [0, 1.2],
      [
        [0, 0, 0],
        [3, 0, 0],
      ],
    ),
    rotTrack(
      'Neck',
      [0, 1.2],
      [
        [0, 0, 0],
        [5, 0, -2],
      ],
    ),
  ]),
]

/* ───────────── Exportar ───────────── */
const scene = new THREE.Scene()
scene.add(root)
scene.updateMatrixWorld(true)
root.userData = {
  teraph: {
    character: 'sofia',
    status: 'placeholder',
    note: 'Modelo procedural provisional generado por scripts/avatar/build-sofia-placeholder.mjs. No es el diseño definitivo.',
    license: 'Original TERAPH',
    generator: 'three.js GLTFExporter',
  },
}

const exporter = new GLTFExporter()
const glb = await exporter.parseAsync(scene, { binary: true, animations: clips, onlyVisible: true })
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, Buffer.from(glb))

// Resumen
let tris = 0
const morphs = new Set()
scene.traverse((o) => {
  if (o.isMesh) {
    const g = o.geometry
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3
    Object.keys(o.morphTargetDictionary ?? {}).forEach((k) => morphs.add(k))
  }
})
console.log(`sofia.glb → ${OUT}`)
console.log(
  `  tamaño: ${(glb.byteLength / 1024).toFixed(1)} KB · triángulos: ${Math.round(tris)} · morph targets: ${morphs.size} · clips: ${clips.length} · huesos: ${bones.length}`,
)
