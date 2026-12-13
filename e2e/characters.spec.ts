import { expect, test } from '@playwright/test'

test.describe('Estudio de personajes', () => {
  test('crear, recargar (persistencia local), editar y eliminar un personaje', async ({ page }) => {
    await page.goto('/inicio')
    await page.getByRole('link', { name: 'Personajes' }).first().click()
    await expect(page).toHaveURL(/\/personajes$/)
    await expect(page.getByRole('heading', { name: 'Crea tu propio personaje' })).toBeVisible()

    await page.getByLabel('Nombre').fill('Lía')
    await page
      .getByRole('radiogroup', { name: 'Rol base' })
      .getByRole('radio', { name: /Apoyo emocional/ })
      .click()
    await page.getByRole('radiogroup', { name: 'Peinado' }).getByRole('radio', { name: 'Moño' }).click()
    await page.getByRole('radiogroup', { name: 'Color de pelo' }).getByRole('radio', { name: 'Pelirrojo' }).click()
    await expect(page.getByRole('img', { name: /Avatar de Lía/ })).toBeVisible()
    await page.getByRole('button', { name: 'Guardar personaje' }).click()
    await expect(page.getByRole('status')).toHaveText('«Lía» guardado en este dispositivo.')

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Lía', level: 3 })).toBeVisible()
    await page.getByRole('button', { name: 'Editar a Lía' }).click()
    await expect(page.getByRole('radiogroup', { name: 'Peinado' }).getByRole('radio', { name: 'Moño' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await page.getByLabel('Nombre').fill('Lía Sol')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByRole('heading', { name: 'Lía Sol', level: 3 })).toBeVisible()

    await page.getByRole('button', { name: 'Eliminar a Lía Sol' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click()
    await expect(page.getByText('Todavía no has creado personajes')).toBeVisible()
  })

  test('la vista previa nunca carga el 3D (ni el modelo provisional de Sofía)', async ({ page }) => {
    const glb: string[] = []
    page.on('request', (r) => r.url().endsWith('.glb') && glb.push(r.url()))
    await page.goto('/personajes')
    await page
      .getByRole('radiogroup', { name: 'Rol base' })
      .getByRole('radio', { name: /Apoyo emocional/ })
      .click()
    await page.getByRole('radio', { name: 'Hablando' }).click()
    await expect(
      page.getByRole('complementary', { name: 'Vista previa del personaje' }).locator('[data-avatar-state]'),
    ).toHaveAttribute('data-avatar-state', 'speaking')
    await expect(page.locator('canvas')).toHaveCount(0)
    expect(glb).toEqual([])
  })

  test('hablar con un personaje propio: su nombre y aspecto, las reglas de su rol base', async ({ page }) => {
    await page.goto('/personajes')
    await page.getByLabel('Nombre').fill('Max')
    await page
      .getByRole('radiogroup', { name: 'Rol base' })
      .getByRole('radio', { name: /Educación financiera/ })
      .click()
    await page.getByRole('button', { name: 'Guardar personaje' }).click()
    await page.getByRole('link', { name: 'Hablar con Max' }).first().click()

    await expect(page).toHaveURL(/\/sala\/daniel\?personaje=char_/)
    await expect(page.getByRole('region', { name: 'Sala de Max' })).toBeVisible()
    await expect(page.getByText('Personaje propio')).toBeVisible()
    await expect(page.getByText(/soy Max, un asistente de inteligencia artificial/).first()).toBeVisible()

    const input = page.getByRole('textbox', { name: 'Mensaje para Max' })
    await input.fill('¿Qué es la regla 50/30/20?')
    await input.press('Enter')
    // Responde con el banco de respuestas de Daniel (rol base) y queda marcado como simulación.
    await expect(page.locator('[data-status="done"]').last()).toContainText('porcentajes', { timeout: 15_000 })

    await page.goto('/conversaciones')
    const row = page.getByRole('listitem').filter({ hasText: '¿Qué es la regla 50/30/20?' }).first()
    await expect(row).toContainText('Max') // el historial muestra al personaje, no a Daniel
    await page.getByText('¿Qué es la regla 50/30/20?').first().click()
    await expect(page.getByRole('region', { name: 'Sala de Max' })).toBeVisible()
  })

  test('un personaje sobre Sofía no guarda la conversación en el dispositivo', async ({ page }) => {
    await page.goto('/personajes')
    await page.getByLabel('Nombre').fill('Lía')
    await page
      .getByRole('radiogroup', { name: 'Rol base' })
      .getByRole('radio', { name: /Apoyo emocional/ })
      .click()
    await page.getByRole('button', { name: 'Guardar personaje' }).click()
    await page.getByRole('link', { name: 'Hablar con Lía' }).first().click()
    await expect(page.getByLabel(/Conversación temporal/)).toBeVisible()
    const input = page.getByRole('textbox', { name: 'Mensaje para Lía' })
    await input.fill('E2E_LIA_PRIVADO me siento mal')
    await input.press('Enter')
    await expect(page.locator('[data-status="done"]').last()).toBeVisible({ timeout: 15_000 })
    const stored = (await page.evaluate(() => localStorage.getItem('teraph:conversations'))) ?? ''
    expect(stored).not.toContain('E2E_LIA_PRIVADO')
  })
})
