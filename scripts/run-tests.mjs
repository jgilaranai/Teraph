// Ejecuta Vitest normalizando la letra de unidad en Windows.
// Con "c:\" en minúscula Vitest carga módulos duplicados y falla con
// "Vitest failed to find the current suite".
import { spawnSync } from 'node:child_process'

let cwd = process.cwd()
if (process.platform === 'win32' && /^[a-z]:/.test(cwd)) cwd = cwd[0].toUpperCase() + cwd.slice(1)

const result = spawnSync('npx', ['vitest', 'run', ...process.argv.slice(2)], { cwd, stdio: 'inherit', shell: true })
process.exit(result.status ?? 1)
