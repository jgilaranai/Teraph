/**
 * Verificación de la build de producción (se ejecuta en `npm run check` tras `vite build`):
 * 1. El Avatar Studio (solo desarrollo) no está en ningún archivo de dist/.
 * 2. El motor 3D (three.js) no se precarga en index.html: solo se descarga al usarlo.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const DIST = 'dist'
const files = []
const walk = (d) =>
  readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : files.push(join(d, f))))
walk(DIST)

const errors = []
const FORBIDDEN = ['avatar-studio', 'Avatar Studio', 'AvatarStudioPage', 'Forzar pérdida de contexto']
for (const f of files.filter((f) => /\.(js|html|css)$/.test(f))) {
  const text = readFileSync(f, 'utf8')
  for (const word of FORBIDDEN)
    if (text.includes(word)) errors.push(`${f} contiene «${word}» (el Studio no debe llegar a producción)`)
}

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const preloaded = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1])
for (const p of preloaded) {
  const code = readFileSync(join(DIST, p.replace(/^\//, '')), 'utf8')
  if (/WebGLRenderer|GLTFLoader/.test(code)) errors.push(`index.html precarga ${p}, que contiene el motor 3D`)
}

// 3. Las páginas sin 3D (inicio, especialistas…) no deben importar three.js de forma estática.
for (const f of files.filter((f) => /assets[\\/](HomePage|SpecialistsPage|CharacterStudioPage|index)-.*\.js$/.test(f))) {
  const code = readFileSync(f, 'utf8')
  // import estáticos: `import{a as b}from"./x.js"` (los dinámicos `import("./x.js")` no cuentan)
  const staticImports = [...code.matchAll(/import\s*[^("']*?from\s*["']\.\/([^"']+)["']/g)].map((m) => m[1])
  for (const dep of staticImports) {
    const depCode = readFileSync(join(DIST, 'assets', dep), 'utf8')
    if (/WebGLRenderer|GLTFLoader/.test(depCode)) errors.push(`${f} importa de forma estática ${dep}, que contiene three.js`)
  }
}

if (errors.length) {
  console.error('✗ verify-build:\n  ' + errors.join('\n  '))
  process.exit(1)
}
console.log(`✓ verify-build: ${files.length} archivos; Avatar Studio ausente; three.js fuera de la carga inicial.`)
