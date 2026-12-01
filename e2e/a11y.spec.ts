import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/**
 * Auditoría automática de accesibilidad (axe-core, WCAG 2.1 A/AA) en cada pantalla,
 * en tema oscuro y claro. Falla ante violaciones «serious» o «critical».
 */
const ROUTES = [
  ['Bienvenida', '/'],
  ['Inicio', '/inicio'],
  ['Especialistas', '/especialistas'],
  ['Perfil', '/especialistas/elena'],
  ['Sala', '/sala/sofia'],
  ['Historial', '/conversaciones'],
  ['Memoria', '/memoria'],
  ['Configuración', '/configuracion'],
  ['Estudio de personajes', '/personajes'],
  ['Avatar Studio (dev)', '/dev/avatar-studio'],
  ['Sala con Sofía 3D', '/sala/sofia?avatarDebug=1'],
] as const

for (const theme of ['dark', 'light'] as const) {
  test.describe(`Accesibilidad · tema ${theme === 'dark' ? 'oscuro' : 'claro'}`, () => {
    for (const [name, path] of ROUTES) {
      test(name, async ({ page }) => {
        await page.addInitScript((t) => {
          localStorage.setItem('teraph:settings', JSON.stringify({ state: { theme: t }, version: 2 }))
        }, theme)
        await page.goto(path)
        await page.waitForTimeout(3300) // deja terminar las animaciones de entrada (la bienvenida tarda ~2,8 s)
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
        const summary = serious.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(' ')}`)
        expect(summary, summary.join('\n')).toEqual([])
      })
    }
  })
}
