import { expect, test, type Page } from '@playwright/test'

const roomAvatar = (page: Page) => page.locator('section[aria-label^="Sala de"] [data-avatar-renderer]').first()
const debugValue = (page: Page, key: string) => page.locator(`[data-debug="${key}"]`)

test.describe('Privacidad · conversaciones de demostración', () => {
  test('continuar una demo de Sofía crea una conversación nueva temporal y no toca la demo', async ({ page }) => {
    await page.goto('/conversaciones')
    await page.getByText('Me cuesta desconectar del trabajo').click()
    await expect(page.getByRole('note')).toContainText('Conversación de demostración')

    const input = page.getByRole('textbox', { name: 'Mensaje para Sofía' })
    await input.fill('E2E_DEMO_SENSIBLE me siento mal')
    await input.press('Enter')
    await expect(page.locator('[data-status="done"]').last()).toBeVisible({ timeout: 15_000 })

    // La nueva conversación es temporal (Sofía = ámbito sensible) y la nota de demo desaparece
    await expect(page.getByLabel(/Conversación temporal/)).toBeVisible()
    await expect(page.getByRole('note')).toHaveCount(0)

    const stored = (await page.evaluate(() => localStorage.getItem('teraph:conversations'))) ?? ''
    expect(stored).not.toContain('E2E_DEMO_SENSIBLE')
    expect(stored).toContain('Me cuesta desconectar del trabajo') // la demo sigue intacta

    await page.reload()
    await page.goto('/conversaciones')
    await page.getByRole('textbox', { name: 'Buscar conversaciones' }).fill('E2E_DEMO_SENSIBLE')
    await expect(page.getByText('No hay conversaciones')).toBeVisible()
  })
})

test.describe('Avatar 3D en la sala', () => {
  test('Sofía se muestra en 3D con un único lienzo WebGL', async ({ page }) => {
    await page.goto('/sala/sofia')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'three', { timeout: 15_000 })
    await expect(page.getByRole('img', { name: /Avatar 3D de Sofía/ })).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(1) // nunca seis escenas 3D
    await expect(page.getByText('Prototipo 3D · modelo provisional')).toBeVisible()
  })

  test('al salir de la sala se libera el lienzo WebGL', async ({ page }) => {
    await page.goto('/sala/sofia')
    await expect(page.locator('canvas')).toHaveCount(1, { timeout: 15_000 })
    await page.getByRole('link', { name: 'Inicio' }).first().click()
    await expect(page).toHaveURL(/\/inicio$/)
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('los especialistas sin modelo siguen en SVG', async ({ page }) => {
    await page.goto('/sala/nora')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'svg')
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('desactivar el avatar 3D en Configuración vuelve al SVG', async ({ page }) => {
    await page.goto('/configuracion')
    await page.getByRole('switch', { name: 'Avatar 3D' }).click()
    await page.goto('/sala/sofia')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'svg')
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('los estados de la conversación llegan al modelo 3D (modo depuración)', async ({ page }) => {
    await page.goto('/sala/sofia?avatarDebug=1')
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)', { timeout: 15_000 })
    const input = page.getByRole('textbox', { name: 'Mensaje para Sofía' })
    await input.fill('Enséñame un ejercicio de respiración')
    await input.press('Enter')
    await expect(debugValue(page, 'Estado')).toHaveText('speaking', { timeout: 10_000 })
    await expect(debugValue(page, 'Visema')).not.toHaveText('—', { timeout: 5_000 })
    await expect(debugValue(page, 'Estado')).toHaveText('idle', { timeout: 20_000 })
  })
})

test.describe('Avatar Lab (solo desarrollo)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/lab/avatares')
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)', { timeout: 15_000 })
  })

  test('cambiar estado activa su animación', async ({ page }) => {
    await page.getByRole('radio', { name: 'thinking' }).click()
    await expect(debugValue(page, 'Estado')).toHaveText('thinking')
    await expect(debugValue(page, 'Animaciones')).toContainText('think_look', { timeout: 8_000 })
  })

  test('cambiar emoción e intensidad se refleja en el motor', async ({ page }) => {
    await page.getByRole('radio', { name: 'warmth' }).click()
    await expect(debugValue(page, 'Emoción')).toContainText('warmth')
  })

  test('los visemas se ven al «decir» una frase', async ({ page }) => {
    await page.getByRole('button', { name: /Decir frase/ }).click()
    await expect(debugValue(page, 'Visema')).toContainText('viseme_', { timeout: 5_000 })
  })

  test('un fallo de carga del modelo cae automáticamente al SVG', async ({ page }) => {
    await page.getByRole('switch', { name: 'Simular fallo de carga del modelo' }).click()
    await expect(debugValue(page, 'Renderizador')).toHaveText('SVG', { timeout: 10_000 })
    await expect(debugValue(page, 'Motivo del SVG')).not.toBeEmpty()
    await expect(page.getByRole('img', { name: /Avatar de Sofía/ }).first()).toBeVisible()
    // Al quitar el fallo vuelve el 3D
    await page.getByRole('switch', { name: 'Simular fallo de carga del modelo' }).click()
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)', { timeout: 15_000 })
  })

  test('movimiento reducido: solo parpadeo y labios', async ({ page }) => {
    await page.getByRole('switch', { name: 'Movimiento reducido' }).click()
    await expect(debugValue(page, 'Movimiento')).toContainText('reducido')
  })

  test('calidad Low limita la resolución a DPR 1', async ({ page }) => {
    await page.getByRole('radio', { name: 'Low' }).click()
    await expect(debugValue(page, 'Calidad')).toContainText('low · DPR 1')
  })
})
