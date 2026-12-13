import { expect, test, type Page } from '@playwright/test'

/** Sofía V3: modelo activo, respaldo V2, clips emocionales en la sala y panel del Avatar Studio. */

const debugValue = (page: Page, key: string) => page.locator(`[data-debug="${key}"]`)
const metric = (page: Page, key: string) => page.locator(`[data-metric="${key}"]`)
const use3D = (page: Page) =>
  page.addInitScript(() => {
    if (sessionStorage.getItem('e2e-init')) return
    sessionStorage.setItem('e2e-init', '1')
    localStorage.setItem('teraph:settings', JSON.stringify({ state: { avatarRenderer: 'three' }, version: 3 }))
  })

test.describe('Sofía V3 en la sala', () => {
  test('carga Sofia-v3.glb (no la versión anterior) con un solo lienzo', async ({ page }) => {
    const models: string[] = []
    page.on('request', (r) => r.url().endsWith('.glb') && models.push(r.url().split('/').pop()!))
    await use3D(page)
    await page.goto('/sala/sofia?avatarDebug=1')
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)', { timeout: 15_000 })
    await expect(debugValue(page, 'Capa emocional')).not.toHaveText('sin clips', { timeout: 10_000 })
    expect(models).toEqual(['Sofia-v3.glb'])
    await expect(page.locator('canvas')).toHaveCount(1)
  })

  test('si V3 no carga, entra la V2 de respaldo (y no el SVG)', async ({ page }) => {
    const models: string[] = []
    page.on('request', (r) => r.url().endsWith('.glb') && models.push(r.url().split('/').pop()!))
    await page.route('**/models/Sofia-v3.glb', (r) => r.fulfill({ status: 404, body: 'no' }))
    await use3D(page)
    await page.goto('/sala/sofia?avatarDebug=1')
    await expect(debugValue(page, 'Respaldo de modelo')).toContainText('Sofía V2', { timeout: 15_000 })
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)')
    // Prueba de que V2 se descarga y SE ANIMA de verdad (no basta con que el panel diga «respaldo»).
    await expect(debugValue(page, 'Animaciones')).toContainText('idle_breathe', { timeout: 10_000 })
    await expect(debugValue(page, 'Capa emocional')).toHaveText('sin clips')
    expect(models).toEqual(['Sofia-v3.glb', 'sofia.glb'])
  })

  test('si fallan V3 y V2, la sala sigue funcionando con el avatar SVG', async ({ page }) => {
    await page.route('**/models/*.glb', (r) => r.fulfill({ status: 404, body: 'no' }))
    await use3D(page)
    await page.goto('/sala/sofia')
    await expect(page.locator('section[aria-label^="Sala de"] [data-avatar-renderer]').first()).toHaveAttribute(
      'data-avatar-renderer',
      'svg',
      { timeout: 15_000 },
    )
    await expect(page.getByRole('textbox', { name: 'Mensaje para Sofía' })).toBeEditable()
  })

  test('el motor emocional de la conversación activa los clips de V3', async ({ page }) => {
    await use3D(page)
    await page.goto('/sala/sofia?avatarDebug=1')
    await expect(debugValue(page, 'Capa emocional')).toHaveText('neutral', { timeout: 15_000 })
    const input = page.getByRole('textbox', { name: 'Mensaje para Sofía' })
    await input.fill('Estoy muy triste, hoy me siento fatal y solo')
    await input.press('Enter')
    await expect(debugValue(page, 'Capa emocional')).toContainText('emotion_', { timeout: 10_000 })
  })
})

test.describe('Avatar Studio · panel de emociones', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dev/avatar-studio')
    await expect(metric(page, 'Renderizador')).toHaveText('3D', { timeout: 15_000 })
    await expect(page.getByTestId('studio-model')).toHaveText('Sofía V3 (prototipo emocional)')
    await expect(page.getByRole('radiogroup', { name: 'Emoción del clip' })).toBeVisible({ timeout: 10_000 })
  })

  test('15 clips en el modelo; los 7 emocionales van a su panel, no al reproductor de animación', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Animaciones (15)' })).toBeVisible()
    const options = await page.getByRole('combobox', { name: 'Animación' }).locator('option').allTextContents()
    expect(options.filter((o) => o.startsWith('emotion_'))).toEqual([])
    expect(options).toHaveLength(9) // «Elige un clip…» + 8 clips de estado
    await expect(page.getByRole('radiogroup', { name: 'Emoción del clip' }).getByRole('radio')).toHaveCount(8) // neutral + 7
  })

  test('seleccionar emoción, regular intensidad y volver a neutral con «Detener»', async ({ page }) => {
    const panel = page.getByTestId('emotion-panel')
    await page.getByRole('radiogroup', { name: 'Emoción del clip' }).getByRole('radio', { name: 'Calidez' }).click()
    await page.getByRole('slider', { name: 'Intensidad del clip emocional' }).fill('1')
    await expect(panel.getByText('100 %')).toBeVisible()
    const warmth = page.getByTestId('emotion-weights').locator('li', { hasText: 'Calidez' }).locator('span').last()
    await expect.poll(async () => Number(await warmth.textContent()), { timeout: 6_000 }).toBeGreaterThan(85)
    await expect(panel.getByText('Clip activo: emotion_warmth (sostenido)')).toBeVisible()
    await page.getByRole('slider', { name: 'Intensidad del clip emocional' }).fill('0.4')
    await expect.poll(async () => Number(await warmth.textContent()), { timeout: 6_000 }).toBeLessThan(50)
    await panel.getByRole('button', { name: 'Detener (vuelta a neutral)' }).click()
    await expect.poll(async () => Number(await warmth.textContent()), { timeout: 8_000 }).toBe(0)
  })

  test('reproducir un clip completo una vez', async ({ page }) => {
    const panel = page.getByTestId('emotion-panel')
    await page.getByRole('radiogroup', { name: 'Emoción del clip' }).getByRole('radio', { name: 'Seriedad' }).click()
    await panel.getByRole('button', { name: 'Reproducir clip completo' }).click()
    await expect(panel.getByText('Clip activo: emotion_serious (una vez)')).toBeVisible({ timeout: 3_000 })
  })

  test('probar una transición entre dos emociones', async ({ page }) => {
    const panel = page.getByTestId('emotion-panel')
    await panel.getByLabel('Emoción de origen').selectOption('empathy')
    await panel.getByLabel('Emoción de destino').selectOption('curiosity')
    await panel.getByRole('button', { name: 'Probar transición' }).click()
    await expect(panel.getByRole('button', { name: 'Transición: Empatía' })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Transición: Interés' })).toBeVisible({ timeout: 4_000 })
    await expect(panel.getByText(/Clip activo: emotion_curiosity/)).toBeVisible({ timeout: 4_000 })
  })

  test('comparar con la V2 anterior y volver a V3', async ({ page }) => {
    await page.getByRole('button', { name: 'Ver V2 (anterior)' }).click()
    await expect(page.getByTestId('studio-model')).toHaveText('Sofía V2 (anterior · respaldo)')
    await expect(page.getByRole('heading', { name: 'Animaciones (8)' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('emotion-panel')).toContainText('no tiene clips emocionales')
    await page.getByRole('button', { name: 'Ver V3' }).click()
    await expect(page.getByRole('heading', { name: 'Animaciones (15)' })).toBeVisible({ timeout: 15_000 })
  })
})
