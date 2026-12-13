# AVATAR_STUDIO_GUIDE — TERAPH Avatar Studio

El Avatar Studio es el editor interno del motor 3D. Sirve para:

- inspeccionar modelos;
- probar animaciones, expresiones, labios, cámara y luz;
- medir el rendimiento en tu propio equipo.

> **Solo desarrollo.** La ruta existe únicamente con `npm run dev`. En la build de producción no se genera su código; `scripts/verify-build.mjs` lo comprueba en cada `npm run check`. El antiguo «Avatar Lab» (`/lab/avatares`) redirige aquí.

## Abrirlo

```bash
npm run dev
# http://localhost:5200/dev/avatar-studio
```

También está en el menú lateral, como «Avatar Studio · dev» (en amarillo).

## Distribución

```
┌──────────── Barra: calidad High/Medium/Low · Comparar SVG/3D · Restablecer · Exportar JSON ───────────┐
│ MODELOS Y RECURSOS │                    VISOR 3D                     │       PROPIEDADES         │
│ · modelos          │   arrastrar = orbitar · rueda = zoom            │ · estado conversacional   │
│ · importar GLB     │                                                 │ · expresión (+ por zonas) │
│ · huesos           │                                                 │ · cámara                  │
│ · morph targets    ├─────────────────────────────────────────────────┤ · iluminación             │
│ · animaciones      │ ANIMACIÓN │ LABIOS (VISEMAS) │ MÉTRICAS         │ · escenario y vista       │
│                    │           │                  │                  │ · robustez (pruebas)      │
└────────────────────┴───────────┴──────────────────┴──────────────────┴───────────────────────────┘
```

## Qué se puede hacer

| Función | Dónde | Notas |
|---|---|---|
| Seleccionar avatar | Panel izquierdo → Modelos | Sofía (provisional) y los modelos importados |
| **Importar GLB/GLTF local** | «Importar GLB / GLTF local» | Ver «Importación segura» |
| Inspeccionar huesos | Panel izquierdo → Huesos | Lista completa + mapeo que usa el motor (`head`, `leftEye`…) |
| Inspeccionar morph targets | Panel izquierdo → Morph targets | Barra con el peso **en vivo** de cada uno; aviso si faltan canales estándar |
| Reproducir y pausar animaciones; cambiar la velocidad | Panel inferior → Animación | Una vez, en bucle o detener; pausa global; velocidad 0–2× |
| Estados conversacionales | Propiedades → Estado | En espera, Escuchando, Pensando, Hablando, Error + «Asentir» |
| **Clips emocionales (V3)** | Propiedades → Emociones (clips V3) | Emoción, intensidad 0–100 %, «Reproducir clip completo», «Detener», transición A→B, capa sí/no y pesos en vivo |
| Comparar V2 y V3 | Barra superior → «Ver V2 (anterior)» / «Ver V3» | Alterna en el mismo visor (un solo lienzo 3D) |
| Expresiones | Propiedades → Expresión | Neutral, Alegría/calidez, Empatía, Preocupación, Reflexión, Calma, Atención, Seriedad |
| Ajustar intensidad | Propiedades → Expresión | Intensidad emocional (0–1) e intensidad global de la expresión (0–1) |
| Control por zonas | «Control por zonas» | Cejas, párpados, mejillas, sonrisa y mandíbula, canal a canal; «×» suelta el canal |
| Probar visemas manualmente | Panel inferior → Labios | Los 15 visemas; articulación 0–1 |
| Hablar | Panel inferior → Labios | «Hablar frase (texto)»: aproximación desde texto. «Secuencia temporizada»: la interfaz de la futura voz. «Cancelar» |
| Parpadeo y respiración | Panel inferior → Animación | Parpadeo automático (sí/no), «Parpadear ahora», respiración (sí/no) |
| Cámara | Propiedades → Cámara | Primer plano, plano medio, plano americano, cuerpo completo; rotación de inspección, elevación y zoom. También arrastrando y con la rueda |
| Iluminación | Propiedades → Iluminación | Cálida (consulta), Neutra, Contraste, Estudio; exposición; luz principal, de relleno, contraluz y ambiental; sombras suaves |
| Escenario y vista | Propiedades → Escenario y vista | Consulta de Sofía o sin escenario; color de fondo, cuadrícula, wireframe y esqueleto |
| Calidad gráfica | Barra superior | High / Medium / Low |
| Comparar SVG y 3D | Barra superior | Pantalla dividida (sigue habiendo **un solo** lienzo WebGL) |
| Restablecer | Barra superior | Todos los controles a sus valores iniciales |
| **Exportar configuración JSON** | Barra superior | `teraph-avatar-<id>.json` con controles, calidad, mapa de huesos, clips y morphs que faltan |
| Robustez | Propiedades → Robustez | Bajada automática de calidad, simular fallo de carga, **forzar una pérdida real del contexto WebGL** |

## Importación segura

Un modelo importado se queda **solo en memoria**: no se sube a ningún sitio ni se guarda. Al quitarlo de la lista (o al cerrar el Studio) se libera.

Antes de parsear el archivo, `modelValidation.ts` rechaza:

- formatos que no sean glTF 2.0 (`.glb` o `.gltf` en JSON) y archivos vacíos o truncados;
- **cualquier recurso externo**: buffers o imágenes con `http(s)://`, `//`, rutas relativas, `file:` o `javascript:`. Solo se admiten el chunk binario del GLB y `data:`;
- imágenes que no sean PNG, JPEG o WebP;
- extensiones que requieren decodificadores no incluidos: Draco y KTX2/Basis. **Meshopt sí está admitido**, porque su decodificador viene dentro de three.js;
- más de 30 MB, ~300.000 triángulos, 256 huesos, 32 texturas, 256 morph targets o 64 animaciones.

Tras el parseo se vuelven a comprobar los valores exactos (triángulos, huesos, texturas y tamaño máximo de textura ≤ 4096 px). Además, el cargador usa un `LoadingManager` que **bloquea** cualquier URL que no sea `data:`, `blob:` o del propio origen. glTF es un formato de datos: no puede ejecutar código.

Lo comprueba el E2E «rechaza un modelo con recursos externos sin hacer peticiones de red».

## Métricas

El panel separa tres tipos de dato:

- **Medido en este dispositivo:** FPS, tiempo por fotograma, draw calls, triángulos renderizados, geometrías y texturas activas (`renderer.info`). Con wireframe, three.js cuenta líneas, así que los triángulos salen a 0.
- **Calculado del modelo:** tamaño del archivo, triángulos, huesos, morphs y clips. Son datos exactos del archivo.
- **Estimado:** memoria de GPU del modelo, una aproximación que no se puede medir desde WebGL.

También muestra el estado del motor: renderizador, animación actual, estado, expresión, visema, calidad, DPR y modo de mirada.

Para medir en tu equipo:

1. Abre el Studio.
2. Elige una calidad.
3. Espera unos segundos y anota los FPS.

Ver [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## Lista de revisión de un modelo nuevo

1. La importación da «✓ Válido», sin errores.
2. Huesos: el mapeo encuentra `head`, `neck`, `leftEye`, `rightEye` y `jaw`.
3. Morph targets: «Faltan 0 canales estándar», o los que falten están justificados.
4. Animaciones: los 8 clips (o papeles equivalentes) y «Animación actual» cambia al cambiar de estado.
5. Expresiones: las 8 se distinguen y son **discretas** a intensidad 0,75.
6. Labios: los 15 visemas se ven; la secuencia temporizada no se entrecorta; «Cancelar» cierra la boca al momento.
7. Cámara: los 4 encuadres funcionan; la rotación de 360° no muestra artefactos.
8. Luz: los 4 esquemas; exposición 0,6–1,6 sin quemar la piel.
9. Rendimiento en tu equipo: High ≥ 55 FPS y Low ≥ 30 FPS.
10. Robustez: el fallo de carga y la pérdida de contexto caen al SVG y se recuperan.
11. Exportar el JSON y adjuntarlo a la revisión.
