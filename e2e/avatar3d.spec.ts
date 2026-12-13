import { readFileSync } from 'node:fs'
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

/** Fija la preferencia de avatar antes de cargar la app (la decisión «automática» depende del equipo). */
const useRenderer = (page: Page, avatarRenderer: 'auto' | 'three' | 'svg', extra: Record<string, unknown> = {}) =>
  page.addInitScript(
    ([r, e]) => {
      // Solo en la primera carga: después manda lo que el usuario cambie en Configuración.
      if (sessionStorage.getItem('e2e-init')) return
      sessionStorage.setItem('e2e-init', '1')
      localStorage.setItem('teraph:settings', JSON.stringify({ state: { avatarRenderer: r, ...e }, version: 3 }))
    },
    [avatarRenderer, extra] as const,
  )

test.describe('Avatar 3D en la sala', () => {
  test('Sofía se muestra en 3D con un único lienzo WebGL', async ({ page }) => {
    await useRenderer(page, 'three')
    await page.goto('/sala/sofia')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'three', { timeout: 15_000 })
    await expect(page.getByRole('img', { name: /Avatar 3D de Sofía/ })).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(1) // nunca seis escenas 3D
    await expect(page.getByText('Prototipo 3D · modelo provisional')).toBeVisible()
  })

  test('al salir de la sala se libera el lienzo WebGL', async ({ page }) => {
    await useRenderer(page, 'three')
    await page.goto('/sala/sofia')
    await expect(page.locator('canvas')).toHaveCount(1, { timeout: 15_000 })
    await page.getByRole('link', { name: 'Inicio' }).first().click()
    await expect(page).toHaveURL(/\/inicio$/)
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('los especialistas sin modelo siguen en SVG', async ({ page }) => {
    await useRenderer(page, 'three')
    await page.goto('/sala/nora')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'svg')
    await expect(page.locator('canvas')).toHaveCount(0)
  })

  test('elegir «2D» en Configuración vuelve al SVG (y quita el aviso de prototipo)', async ({ page }) => {
    await useRenderer(page, 'three')
    await page.goto('/configuracion')
    await page.getByRole('radiogroup', { name: 'Tipo de avatar' }).getByRole('radio', { name: '2D' }).click()
    await page.goto('/sala/sofia')
    await expect(roomAvatar(page)).toHaveAttribute('data-avatar-renderer', 'svg')
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.getByText('Prototipo 3D · modelo provisional')).toHaveCount(0)
  })

  test('escenario 3D opcional: la consulta de Sofía se dibuja en el lienzo', async ({ page }) => {
    await useRenderer(page, 'three', { avatarScene3D: true })
    await page.goto('/sala/sofia?avatarDebug=1')
    await expect(debugValue(page, 'Renderizador')).toHaveText('3D (Three.js)', { timeout: 15_000 })
    // La consulta añade geometría: muchas más llamadas de dibujo que el personaje solo.
    await expect
      .poll(async () => Number((await debugValue(page, 'GPU').textContent())?.split(' ')[0]), { timeout: 10_000 })
      .toBeGreaterThan(60)
  })

  test('los estados de la conversación llegan al modelo 3D (modo depuración)', async ({ page }) => {
    await useRenderer(page, 'three')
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

const metric = (page: Page, key: string) => page.locator(`[data-metric="${key}"]`)
const studioRadio = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true }).click()

test.describe('Avatar Studio (solo desarrollo)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dev/avatar-studio')
    await expect(metric(page, 'Renderizador')).toHaveText('3D', { timeout: 15_000 })
  })

  test('inspecciona huesos, morph targets y animaciones del modelo', async ({ page }) => {
    await expect(page.getByTestId('bone-list')).toContainText('LeftEye')
    await expect(page.getByTestId('morph-list')).toContainText('viseme_aa')
    await expect(page.getByRole('heading', { name: 'Morph targets (41)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Animaciones (15)' })).toBeVisible() // Sofía V3
    await expect(metric(page, 'Tamaño del archivo')).toHaveText(/^\d+(\.\d+)? (KB|MB)$/)
    await expect(metric(page, 'Draw calls')).not.toHaveText('—')
  })

  test('estados, expresiones y visemas controlan el motor', async ({ page }) => {
    await studioRadio(page, 'Estado', 'Pensando')
    await expect(metric(page, 'Animación actual')).toContainText('think_look', { timeout: 8_000 })
    await studioRadio(page, 'Expresión', 'Alegría / calidez')
    await expect(metric(page, 'Expresión activa')).toContainText('warmth')
    const aa = page.getByRole('group', { name: 'Visemas' }).getByRole('button', { name: 'aa', exact: true })
    await aa.click()
    await expect(metric(page, 'Visema activo')).toContainText('viseme_aa')
    await aa.click()
    await page.getByRole('button', { name: 'Secuencia temporizada' }).click()
    await expect(metric(page, 'Visema activo')).toContainText('viseme_', { timeout: 3_000 })
  })

  test('reproducir, pausar y cambiar la velocidad de un clip', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Animación' }).selectOption('talk_gesture_b')
    await page.getByRole('button', { name: 'Reproducir en bucle' }).click()
    await expect(metric(page, 'Animación actual')).toContainText('talk_gesture_b', { timeout: 5_000 })
    await page.getByRole('button', { name: 'Pausar' }).click()
    await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible()
    await page.getByRole('slider', { name: 'Velocidad de reproducción' }).fill('0.5')
    await expect(page.getByText('Velocidad 0.50×')).toBeVisible()
  })

  test('cámara, luz, escenario, cuadrícula y wireframe sin errores', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const p of ['Primer plano', 'Plano americano', 'Cuerpo completo']) await studioRadio(page, 'Encuadre', p)
    for (const l of ['Neutra', 'Contraste', 'Estudio (inspección)']) await studioRadio(page, 'Esquema de luz', l)
    await studioRadio(page, 'Escenario', 'Sin escenario (2D / transparente)')
    await page.getByRole('switch', { name: 'Cuadrícula' }).click()
    await page.getByRole('switch', { name: 'Modo wireframe' }).click()
    await page.getByRole('switch', { name: 'Mostrar esqueleto' }).click()
    await page.getByRole('switch', { name: 'Sombras suaves' }).click()
    await expect(metric(page, 'Renderizador')).toHaveText('3D')
    expect(errors).toEqual([])
  })

  test('importa un GLB local válido y lo inspecciona', async ({ page }) => {
    await page.getByTestId('studio-import').setInputFiles('public/models/sofia.glb')
    await expect(page.getByTestId('import-report')).toContainText('✓ Válido')
    await expect(page.getByTestId('studio-model')).toHaveText('sofia.glb')
    await expect(page.getByText('Importado (local) · GLB')).toBeVisible()
    await expect(metric(page, 'Renderizador')).toHaveText('3D', { timeout: 15_000 })
    await expect(page.getByTestId('bone-list')).toContainText('Head', { timeout: 10_000 })
    await page.getByRole('button', { name: 'Quitar sofia.glb' }).click()
    await expect(page.getByTestId('studio-model')).toHaveText('Sofía V3 (prototipo emocional)')
  })

  test('rechaza un modelo con recursos externos sin hacer peticiones de red', async ({ page }) => {
    const external: string[] = []
    page.on('request', (r) => {
      // Solo se permite el propio servidor de la app (localhost / 127.0.0.1), data: y blob:.
      if (!/^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/|data:|blob:)/.test(r.url())) external.push(r.url())
    })
    const gltf = JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ uri: 'https://malicioso.example/robo.bin', byteLength: 36 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ count: 3 }],
    })
    const input = page.getByTestId('studio-import')
    await input.setInputFiles({ name: 'malo.gltf', mimeType: 'model/gltf+json', buffer: Buffer.from(gltf) })
    await expect(page.getByTestId('import-report')).toContainText('✗ Rechazado')
    await expect(page.getByTestId('import-report')).toContainText('recurso externo')
    await input.setInputFiles({
      name: 'texto.glb',
      mimeType: 'model/gltf-binary',
      buffer: Buffer.from('no soy un modelo, solo texto'),
    })
    await expect(page.getByTestId('import-report')).toContainText('✗ Rechazado')
    expect(external).toEqual([])
  })

  test('un fallo de carga cae al SVG y se recupera', async ({ page }) => {
    await page.getByRole('switch', { name: 'Simular fallo de carga' }).click()
    await expect(page.getByRole('alert')).toContainText('Fallback SVG', { timeout: 10_000 })
    await expect(metric(page, 'Renderizador')).toHaveText('SVG')
    await page.getByRole('switch', { name: 'Simular fallo de carga' }).click()
    await expect(metric(page, 'Renderizador')).toHaveText('3D', { timeout: 15_000 })
  })

  test('una pérdida real del contexto WebGL cae al SVG sin romper la página', async ({ page }) => {
    await page.getByRole('button', { name: 'Forzar pérdida de contexto WebGL' }).click()
    await expect(page.getByRole('alert')).toContainText('contexto WebGL', { timeout: 10_000 })
    await expect(metric(page, 'Renderizador')).toHaveText('SVG')
  })

  test('calidad Low limita la resolución y comparar SVG/3D mantiene un solo lienzo', async ({ page }) => {
    await page.getByRole('radiogroup', { name: 'Calidad gráfica' }).getByRole('radio', { name: 'Low' }).click()
    await expect(metric(page, 'Calidad')).toContainText('low · DPR 1', { timeout: 8_000 })
    await page.getByRole('button', { name: 'Comparar SVG / 3D' }).click()
    await expect(page.locator('[data-studio] [data-avatar-renderer]')).toHaveCount(2)
    await expect(page.locator('canvas')).toHaveCount(1)
  })

  test('exporta la configuración del avatar en JSON', async ({ page }) => {
    await expect(page.getByTestId('bone-list')).toContainText('Head') // modelo cargado
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Exportar JSON' }).click()
    const file = await (await download).path()
    const json = JSON.parse(readFileSync(file, 'utf8'))
    expect(json).toMatchObject({ format: 'teraph-avatar-config', avatarId: 'sofia', quality: 'high' })
    expect(json.boneMap.head).toBe('Head')
  })

  test('el antiguo Avatar Lab redirige al Studio', async ({ page }) => {
    await page.goto('/lab/avatares')
    await expect(page).toHaveURL(/\/dev\/avatar-studio$/)
  })
})
