import type { PlatformServices } from '@/core/interfaces/platform'
import { createWebPlatform } from './web'

/**
 * Punto único de acceso a los servicios de plataforma.
 * Fase futura (Capacitor): detectar `Capacitor.isNativePlatform()` y devolver
 * los adaptadores nativos de src/platform/capacitor sin tocar el resto de la app.
 */
let instance: PlatformServices | null = null

export function getPlatform(): PlatformServices {
  instance ??= createWebPlatform()
  return instance
}
