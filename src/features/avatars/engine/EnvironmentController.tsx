import type { AnimationQuality } from '@/core/types'
import type { EnvironmentId } from './types'

/**
 * EnvironmentController: escenarios 3D intercambiables.
 * - 'none': fondo transparente (se ve el entorno 2D de la app) o un color liso.
 * - 'consultation': consulta provisional de Sofía (paredes neutras, luz cálida, butaca,
 *   lámpara, planta y estantería) hecha solo con geometrías y materiales básicos.
 * Cada especialista tendrá el suyo más adelante. R3F libera geometrías y materiales al desmontar.
 */

export interface EnvironmentSpec {
  label: string
  /** Desplazamiento vertical del personaje (p. ej. sentado en una butaca). */
  avatarOffsetY: number
  /** Color de fondo/niebla del escenario. */
  background: string | null
}

export const ENVIRONMENTS: Record<EnvironmentId, EnvironmentSpec> = {
  none: { label: 'Sin escenario (2D / transparente)', avatarOffsetY: 0, background: null },
  consultation: { label: 'Consulta de Sofía (provisional)', avatarOffsetY: -0.45, background: '#2b2230' },
}

const WALL = '#cdbfb2'
const WALL_SIDE = '#c2b3a6'
const FLOOR = '#7c5f4b'
const FABRIC = '#8f7fb8'
const WOOD = '#9a7357'

export function Environment3D({ id, quality, shadows }: { id: EnvironmentId; quality: AnimationQuality; shadows: boolean }) {
  if (id === 'none') return null
  const rich = quality !== 'low'
  return (
    <group name="Environment_Consultation">
      <fog attach="fog" args={['#2b2230', 6, 14]} />
      {/* Suelo y alfombra */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows}>
        <planeGeometry args={[9, 7]} />
        <meshStandardMaterial color={FLOOR} roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0.35]} receiveShadow={shadows}>
        <circleGeometry args={[1.25, 48]} />
        <meshStandardMaterial color="#b9a7c9" roughness={1} />
      </mesh>
      {/* Paredes */}
      <mesh position={[0, 1.6, -2.2]} receiveShadow={shadows}>
        <planeGeometry args={[9, 3.2]} />
        <meshStandardMaterial color={WALL} roughness={0.95} />
      </mesh>
      <mesh position={[-2.6, 1.6, 0.4]} rotation={[0, Math.PI / 2.4, 0]}>
        <planeGeometry args={[6, 3.2]} />
        <meshStandardMaterial color={WALL_SIDE} roughness={0.95} />
      </mesh>
      {/* Zócalo */}
      <mesh position={[0, 0.05, -2.19]}>
        <boxGeometry args={[9, 0.1, 0.02]} />
        <meshStandardMaterial color="#efe6dc" />
      </mesh>

      {/* Ventana con luz cálida */}
      <group position={[1.35, 1.75, -2.18]}>
        <mesh>
          <boxGeometry args={[1.15, 1.35, 0.04]} />
          <meshStandardMaterial color="#efe6dc" />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[1.0, 1.2]} />
          <meshStandardMaterial color="#ffe7c7" emissive="#ffd9a8" emissiveIntensity={0.9} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <boxGeometry args={[0.03, 1.2, 0.01]} />
          <meshStandardMaterial color="#efe6dc" />
        </mesh>
      </group>

      {/* Cuadro */}
      <group position={[-1.15, 1.85, -2.18]}>
        <mesh>
          <boxGeometry args={[0.7, 0.5, 0.03]} />
          <meshStandardMaterial color={WOOD} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.6, 0.4]} />
          <meshStandardMaterial color="#a99bff" roughness={1} />
        </mesh>
        <mesh position={[0.08, -0.06, 0.025]}>
          <circleGeometry args={[0.11, 32]} />
          <meshStandardMaterial color="#f2c9a0" roughness={1} />
        </mesh>
      </group>

      {/* Butaca: el personaje se sienta en ella (avatarOffsetY) */}
      <group position={[0, 0, -0.05]}>
        <mesh position={[0, 0.41, 0.02]} castShadow={shadows} receiveShadow={shadows}>
          <boxGeometry args={[0.78, 0.18, 0.68]} />
          <meshStandardMaterial color={FABRIC} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.2, 0.02]} castShadow={shadows}>
          <boxGeometry args={[0.78, 0.24, 0.66]} />
          <meshStandardMaterial color="#6f6194" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.82, -0.28]} castShadow={shadows} receiveShadow={shadows}>
          <boxGeometry args={[0.8, 0.82, 0.16]} />
          <meshStandardMaterial color={FABRIC} roughness={0.9} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.44, 0.56, 0.02]} castShadow={shadows}>
            <boxGeometry args={[0.12, 0.3, 0.7]} />
            <meshStandardMaterial color="#7d6ea8" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Mesita y lámpara */}
      <group position={[0.95, 0, 0.15]}>
        <mesh position={[0, 0.27, 0]} castShadow={shadows}>
          <cylinderGeometry args={[0.24, 0.24, 0.04, 32]} />
          <meshStandardMaterial color={WOOD} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.03, 0.05, 0.26, 12]} />
          <meshStandardMaterial color={WOOD} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.02, 0.06, 0.26, 12]} />
          <meshStandardMaterial color="#e8dccd" />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.1, 0.17, 0.18, 24, 1, true]} />
          <meshStandardMaterial color="#ffe2b8" emissive="#ffc98a" emissiveIntensity={1.1} side={2} />
        </mesh>
        {rich && <pointLight position={[0, 0.6, 0]} color="#ffc98a" intensity={1.4} distance={2.6} decay={2} />}
      </group>

      {rich && (
        <>
          {/* Planta */}
          <group position={[-1.25, 0, -0.9]}>
            <mesh position={[0, 0.2, 0]} castShadow={shadows}>
              <cylinderGeometry args={[0.17, 0.13, 0.4, 20]} />
              <meshStandardMaterial color="#e6dccf" roughness={0.8} />
            </mesh>
            {(
              [
                [0, 0.62, 0, 0.24],
                [0.13, 0.82, 0.04, 0.18],
                [-0.12, 0.78, -0.05, 0.2],
                [0.02, 0.98, -0.02, 0.15],
              ] as const
            ).map(([x, y, z, r], i) => (
              <mesh key={i} position={[x, y, z]} castShadow={shadows}>
                <icosahedronGeometry args={[r, 1]} />
                <meshStandardMaterial color={i % 2 ? '#5f8a5b' : '#4f7a4d'} roughness={0.9} flatShading />
              </mesh>
            ))}
          </group>
          {/* Estantería con libros */}
          <group position={[-2.05, 0, -1.4]} rotation={[0, Math.PI / 2.4, 0]}>
            {[0.45, 0.95, 1.45].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <boxGeometry args={[0.9, 0.03, 0.3]} />
                <meshStandardMaterial color={WOOD} />
              </mesh>
            ))}
            {[0.6, 1.1].flatMap((y, row) =>
              [0, 1, 2, 3, 4].map((i) => (
                <mesh key={`${y}-${i}`} position={[-0.32 + i * 0.13 + row * 0.04, y, 0]}>
                  <boxGeometry args={[0.09, 0.26 - (i % 3) * 0.03, 0.22]} />
                  <meshStandardMaterial color={['#a99bff', '#e2b07a', '#8fb3a5', '#d98f8f', '#c9c0e8'][(i + row) % 5]} />
                </mesh>
              )),
            )}
          </group>
        </>
      )}
    </group>
  )
}
