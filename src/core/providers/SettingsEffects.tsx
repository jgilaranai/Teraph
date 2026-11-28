import { useEffect, type ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import { useSettingsStore } from '@/stores/settingsStore'

/**
 * Aplica las preferencias globales al documento (tema, contraste, tamaño de
 * texto, movimiento) mediante atributos que leen los tokens CSS.
 */
export function SettingsEffects({ children }: { children: ReactNode }) {
  const theme = useSettingsStore((s) => s.theme)
  const highContrast = useSettingsStore((s) => s.highContrast)
  const fontScale = useSettingsStore((s) => s.fontScale)
  const reduceMotion = useSettingsStore((s) => s.reduceMotion)
  const quality = useSettingsStore((s) => s.animationQuality)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.contrast = highContrast ? 'high' : 'normal'
    root.dataset.motion = reduceMotion || quality === 'low' ? 'low' : 'normal'
    root.style.setProperty('--font-scale', String(fontScale))
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#F3F4FA' : '#0B1020')
  }, [theme, highContrast, fontScale, reduceMotion, quality])

  return <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>
}
