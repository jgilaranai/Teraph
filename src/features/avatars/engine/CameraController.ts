import * as THREE from 'three'
import type { CameraPresetId } from './types'

/**
 * CameraController: encuadres cinematográficos calculados a partir de las medidas REALES
 * del modelo (altura de los ojos y límites), así que sirven para cualquier personaje.
 * Lógica pura (testeable) + un aplicador amortiguado para la cámara de three.js.
 */

export interface ModelBounds {
  minY: number
  maxY: number
  /** Altura de los ojos (o una estimación desde el hueso de la cabeza). */
  eyeY: number
  centerX: number
  centerZ: number
  width: number
}

export const CAMERA_PRESETS: Record<CameraPresetId, { label: string; fov: number; below: number; above: number }> = {
  // below/above: metros por debajo de los ojos y por encima del modelo que entran en plano.
  closeup: { label: 'Primer plano', fov: 24, below: 0.2, above: 0.04 },
  medium: { label: 'Plano medio', fov: 26, below: 0.58, above: 0.08 },
  american: { label: 'Plano americano', fov: 30, below: 0.85, above: 0.1 },
  full: { label: 'Cuerpo completo', fov: 32, below: 1.65, above: 0.15 },
}

export interface CameraOptions {
  /** Rotación de inspección alrededor del personaje (grados). */
  orbitYaw?: number
  orbitPitch?: number
  /** Multiplicador de distancia (0,5 = más cerca, 2 = más lejos). */
  zoom?: number
  /** Ancho / alto del lienzo: en vertical (móvil) se aleja para que quepa el ancho. */
  aspect?: number
  fov?: number
  /**
   * Altura del suelo del escenario. Si existe, los planos abiertos llegan hasta él aunque el
   * modelo no tenga piernas (p. ej. el busto provisional sentado en la butaca).
   */
  groundY?: number
}

export interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

/** Mide el modelo: límites y altura de los ojos. */
export function measureBounds(root: THREE.Object3D, eyeNames = ['LeftEye', 'RightEye'], headName = 'Head'): ModelBounds {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const v = new THREE.Vector3()
  let eyeY: number | null = null
  for (const n of eyeNames) {
    const o = root.getObjectByName(n)
    if (o) eyeY = Math.max(eyeY ?? -Infinity, o.getWorldPosition(v).y)
  }
  if (eyeY === null) {
    const head = root.getObjectByName(headName)
    eyeY = head ? head.getWorldPosition(v).y + 0.12 : box.max.y - (box.max.y - box.min.y) * 0.07
  }
  const c = box.getCenter(v)
  return { minY: box.min.y, maxY: box.max.y, eyeY, centerX: c.x, centerZ: c.z, width: box.max.x - box.min.x }
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/** Calcula la pose de cámara para un encuadre. Pura. */
export function computeCameraPose(preset: CameraPresetId, b: ModelBounds, o: CameraOptions = {}): CameraPose {
  const p = CAMERA_PRESETS[preset]
  const fov = o.fov ?? p.fov
  const floor = o.groundY !== undefined ? Math.min(o.groundY, b.minY) : b.minY - 0.05
  const lo = Math.max(floor, b.eyeY - p.below)
  const hi = b.maxY + p.above
  const half = (hi - lo) / 2
  const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
  const aspect = o.aspect && o.aspect > 0 ? o.aspect : 16 / 9
  // Distancia para que quepa el alto y, en formatos estrechos, también el ancho.
  const distV = half / t
  const distH = (b.width * 0.75) / (t * aspect)
  const dist = Math.max(distV, distH) * clamp(o.zoom ?? 1, 0.4, 2.5)
  const targetY = lo + half
  const yaw = THREE.MathUtils.degToRad(clamp(o.orbitYaw ?? 0, -180, 180))
  const pitch = THREE.MathUtils.degToRad(clamp(o.orbitPitch ?? 0, -25, 35))
  // Cámara a la altura de los ojos en planos cortos; algo más alta en planos abiertos.
  const camY = targetY + (Math.min(b.eyeY, hi) - targetY) * 0.35 + Math.sin(pitch) * dist
  const flat = Math.cos(pitch) * dist
  return {
    position: [b.centerX + Math.sin(yaw) * flat, camY, b.centerZ + Math.cos(yaw) * flat],
    target: [b.centerX, targetY, b.centerZ],
    fov,
  }
}

/** Aplica una pose con amortiguación (sin saltos al cambiar de encuadre). */
export class CameraController {
  private pos = new THREE.Vector3()
  private look = new THREE.Vector3()
  private current = new THREE.Vector3()
  private first = true

  apply(camera: THREE.PerspectiveCamera, pose: CameraPose, dt: number, smooth = true) {
    this.pos.set(...pose.position)
    this.look.set(...pose.target)
    const k = !smooth || this.first ? 1 : 1 - Math.pow(0.002, Math.min(dt, 0.1))
    this.first = false
    camera.position.lerp(this.pos, k)
    this.current.lerp(this.look, k)
    if (k === 1) this.current.copy(this.look)
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov += (pose.fov - camera.fov) * k
      camera.updateProjectionMatrix()
    }
    camera.lookAt(this.current)
  }
}
