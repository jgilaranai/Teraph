# PERFORMANCE_REPORT — TERAPH 3D ENGINE (0.2.2)

> Este informe distingue entre lo **medido**, lo **calculado** a partir del archivo y lo **estimado**. Los objetivos (60 FPS en un ordenador potente, 30 FPS en móvil) son **objetivos, no resultados garantizados**.

## 1. Entorno de medición

| Campo | Valor |
|---|---|
| Navegador | Chrome de escritorio controlado por Playwright (pruebas automáticas) |
| GPU informada por WebGL | `ANGLE (NVIDIA, NVIDIA GeForce RTX 3060, Direct3D11)`, leída con `WEBGL_debug_renderer_info` |
| Núcleos lógicos | 12 |
| DPR | 1 (ventana automatizada de 1920×1080) |
| Fecha | 2026-12-01 |

**Importante:**

- Es un **PC de sobremesa con una GPU dedicada potente**. Estas cifras **no representan** un portátil medio ni un móvil.
- La ventana automatizada trabaja a DPR 1. Una pantalla HiDPI real (DPR 2) dibuja hasta 4 veces más píxeles en High.
- El ritmo de fotogramas de una ventana automatizada puede no estar sincronizado con el refresco de un monitor real.

## 2. Medido (Avatar Studio, Sofía provisional, plano medio)

Cada fila es una lectura tras ~4 s estable en la calidad indicada.

| Escenario | Calidad | FPS | ms/fotograma | Draw calls | Triángulos renderizados | Geometrías | Texturas |
|---|---|---|---|---|---|---|---|
| Consulta 3D | High | 126 | 8,0 | 94 | 42.954 | 54 | 18 |
| Consulta 3D | Medium | 128 | 7,8 | 94 | 42.954 | 54 | 18 |
| Consulta 3D | Low | 130 | 7,7 | 48 | 21.162 | 48 | 16 |
| Sin escenario | High | 128 | 7,8 | 64 | 41.928 | 32 | 18 |
| Sin escenario | Medium | 128 | 7,8 | 64 | 41.928 | 32 | 18 |
| Sin escenario | Low | 128 | 7,8 | 32 | 20.964 | 32 | 16 |

Lectura:

- En High y Medium los draw calls y triángulos son ~el doble que en Low. Es el **paso de sombras**: el modelo se dibuja dos veces. Low desactiva sombras y contraluz.
- High y Medium dan la misma geometría porque **todavía no hay LOD** (§5). Se diferencian en DPR máximo, tamaño del mapa de sombras y balanceo idle.
- Con este hardware el motor va sobrado en las tres calidades. **Falta medir en un portátil medio (iGPU) y en un móvil de gama media.**

### 2b. Sofía V3 frente a V2 (0.2.4, mismo equipo y método, consulta 3D, primer plano)

| Modelo | Calidad | FPS | ms | Draw calls | Triángulos renderizados | Memoria GPU estimada |
|---|---|---|---|---|---|---|
| V3 | High | 141 | 7,1 | 144 | 156.482 | ≈ 2,63 MB |
| V3 | Medium | 141 | 7,1 | 144 | 156.482 | ≈ 2,63 MB |
| V3 | Low | 137 | 7,3 | 73 | 77.926 | ≈ 2,63 MB |
| V2 | High | 145 | 6,9 | 94 | 42.954 | ≈ 0,8 MB |
| V2 | Medium | 143 | 7,0 | 94 | 42.954 | ≈ 0,8 MB |
| V2 | Low | 149 | 6,7 | 48 | 21.162 | ≈ 0,8 MB |

V3 multiplica por ~3,6 la geometría y por ~3,3 la memoria. En este PC no se nota; **en portátiles y móviles hay que medirlo**. Se recomienda un LOD de V3 para Medium y Low.

## 3. Calculado del archivo (exacto)

| Dato | Sofía provisional |
|---|---|
| Tamaño del GLB | 899 KB (objetivo ≤ 6 MB) |
| Triángulos | 20.964 (objetivo ≤ 40.000 en High) |
| Huesos · morph targets · clips | 9 · 41 · 8 |
| Texturas | 0 (color por vértice) |

## 4. Estimado

| Dato | Valor | Método |
|---|---|---|
| Memoria de GPU del modelo | ≈ 0,8 MB | Suma de atributos (incluidos los morphs) + texturas RGBA ×1,33. WebGL no permite medir el consumo real |
| Descarga del motor | Chunk `AvatarRenderer` ~556 KB + `AssetManager` ~428 KB sin comprimir | Tamaños de `dist/` (sin gzip). Solo se descarga al usar el 3D |

## 5. Medidas implementadas

- **DPR limitado** por calidad: 2 / 1,5 / 1.
- **Sombras** solo en High (PCF 1024, radio 4) y Medium (512). En Low no hay sombras ni contraluz.
- **Bajada automática de calidad** (`FpsGovernor`): < 45 FPS en High o < 40 FPS en Medium durante 3 s → un nivel menos. Nunca sube sola.
- **Pausa** con la pestaña oculta (`frameloop="never"`).
- **Carga diferida**: three.js no está en la carga inicial (lo verifica `scripts/verify-build.mjs`).
- **Gestión de GPU**: `AssetManager` con contador de referencias; `disposeObject3D` libera geometrías, materiales y texturas 1,5 s después del último uso. R3F libera el escenario al desmontarlo.
- **Pérdida de contexto WebGL** → SVG (probado de verdad con `WEBGL_lose_context` en el E2E).
- **Movimiento reducido** → solo parpadeo y labios.
- **Un único lienzo 3D**: miniaturas y tarjetas siempre en SVG.
- **Automático** (`chooseRenderer`): exige WebGL2, ≥ 4 núcleos, ≥ 4 GB (si el navegador lo informa) y sin ahorro de datos.

## 6. Pendiente (no hecho en esta fase)

| Tema | Motivo |
|---|---|
| LOD1 / LOD2 (20k / 8k triángulos) | Llegará con el modelo definitivo, hecho por un artista |
| Texturas KTX2 | Requiere el transcodificador Basis local en `public/`; se añadirá con el modelo definitivo |
| Medición en portátil medio y móvil | No hay esos dispositivos en este entorno |
| Calidad Low con menos geometría | Hoy reduce DPR, sombras y movimiento, no la malla |

## 7. Cómo medir en tu equipo

1. `npm run dev` → `http://localhost:5200/dev/avatar-studio`.
2. Maximiza la ventana y elige High.
3. Espera 5 s y anota FPS y ms del panel **Métricas → Medido en este dispositivo**.
4. Repite con Medium y Low, con y sin escenario.
5. Criterio de aceptación (AVATAR_SPECIFICATION §9): **≥ 55 FPS en High** en el equipo de referencia y **≥ 30 FPS en Low**.
