# SOFIA_V3_REVIEW — Integración de Sofía V3 y sus clips emocionales (TERAPH 0.2.4)

Respuesta al encargo «Vamos a integrar el nuevo modelo 3D de Sofía V3 en TERAPH».

## Resumen

| Objetivo | Estado | Dónde |
|---|---|---|
| 1. V3 como modelo activo; la anterior, de respaldo | ✅ | `avatarRegistry.ts`: `sofia` → `Sofia-v3.glb`; `sofia-v2` → `sofia.glb` (sin tocar). Si V3 no carga: V2 → SVG |
| 2. Referencias actualizadas | ✅ | `src/config/assistants.ts` y `src/features/avatars/engine/avatarRegistry.ts` |
| 3. Siete clips emocionales integrados | ✅ | `EMOTION_CLIPS` en `animationPlan.ts`; muestreados por `EmotionClipController` |
| 4. Conectados al motor emocional | ✅ | La emoción y la intensidad de la conversación (`services/emotion`) activan el clip correspondiente |
| 5. Transiciones suaves, intensidad variable y vuelta a neutral | ✅ | Amortiguación por emoción: subida 0,3 s y bajada 0,8 s (vida media); corte por debajo del 2 % |
| 6. Sin conflictos con parpadeo, mirada, respiración, visemas y labios | ✅ | Canales reservados; tests deterministas (ver §3) |
| 7. Panel del Avatar Studio | ✅ | «Emociones (clips V3)»: emoción, intensidad 0–100 %, reproducir y detener, transición A→B, capa sí/no, pesos en vivo, botón V2 ⇄ V3 |
| 8. SVG de respaldo | ✅ | Intacto; último escalón tras V3 y V2 (E2E) |
| 9. Sin cambios de diseño ni funciones eliminadas | ✅ | Solo se añade el panel del Studio y dos filas al panel de depuración de la sala |
| 10. Pruebas, 15 clips y carga del modelo | ✅ | 226 unitarios y 65 E2E en verde (ver §5) |
| No ejecutar `npm run avatar:build` | ✅ | No se ha ejecutado; `sofia.glb` no ha cambiado |

## 1. El archivo Sofia-v3.glb (medido)

| Dato | Sofía V3 | Sofía V2 (respaldo) |
|---|---|---|
| Tamaño | 3.128.480 bytes (2,98 MB) | 920.472 bytes (899 KB) |
| Triángulos | **77.728** | 20.964 |
| Mallas | 57 | — |
| Huesos | 9 (los mismos) | 9 |
| Morph targets | 41 (contrato completo) | 41 |
| Clips | **15** = 8 de estado + 7 emocionales | 8 |
| Texturas | 0 | 0 |
| Extensiones | `KHR_materials_emissive_strength` (admitida) | — |
| Validación de seguridad | ✅ sin errores | ✅ |

**Metadatos del propio archivo:** `status: "emotion-prototype-v3"` y la nota «Modelo procedural provisional generado por scripts/avatar/sofia-v3.mjs. No es el diseño definitivo».

En consecuencia, **V3 se mantiene marcado como provisional** (`status: 'placeholder'`) y la interfaz sigue mostrando «Prototipo 3D · modelo provisional».

## 2. Cómo se integran los clips emocionales

Cada clip emocional dura 3 s: sube (0–0,5 s), se mantiene y baja (2,5–3 s). Al inspeccionarlos aparecieron **canales que pertenecen a otros controladores**:

| Canal en los clips | Problema si se reproducen tal cual | Decisión |
|---|---|---|
| `eyeBlinkLeft/Right` = 1 hacia 1,5 s (parpadeo incrustado) | Doble parpadeo, o parpadeo a destiempo | **Ignorado.** Manda el `BlinkController` |
| Rotación de `LeftEye`/`RightEye` | Pelea con la mirada hacia el usuario y los micro-sacádicos | **Ignorada.** Manda el `GazeController` |
| `jawOpen` (calidez llega a 0,24) | Abre la boca mientras los visemas la mueven | **Solo fuera del habla.** Al hablar mandan los visemas |
| `mouthSmile`/`mouthFrown` | Pueden tapar la articulación | Al hablar se atenúan al 60 % |
| Cejas, entrecerrar/abrir ojos, mejillas | — | **Usados** |
| Rotación de `Head` y `Spine2` | — | **Usada** como desplazamiento aditivo sobre el mixer. Desactivada con movimiento reducido |

Por eso los clips emocionales **no se reproducen en el AnimationMixer**, sino que los muestrea la nueva capa **`EmotionClipController`** (sin React, como el resto del núcleo):

- **Modo sostenido** (conversación): mientras la emoción está activa, la capa recorre en vaivén lento la zona estable del clip (0,7–2,2 s). Así la expresión «respira» sin saltos.
- **Modo «una vez»** (Studio): reproduce el clip completo con su envolvente original.
- **El peso de cada emoción lo decide el motor:** intensidad × expresividad del personaje × «sutil» (0,75), amortiguada.
  - Varias emociones pueden coexistir durante una transición; su suma se limita a 1.
- **Mezcla con la expresión base:** `cara = base × (1 − peso_capa) + clip`. Con la capa a 0 se vuelve exactamente al comportamiento anterior.
- **En estado de error manda el estado:** la capa vuelve a neutral.
- **Modelos sin clips emocionales** (V2 o importados): la capa no hace nada y la expresión base funciona igual que antes.

## 3. Ausencia de conflictos (verificado)

| Comprobación | Test |
|---|---|
| El parpadeo incrustado no llega a la cara: con el parpadeo automático apagado, `eyeBlink` se mantiene en 0 durante todo el clip «seriedad» | `sofiaV3.test.ts` |
| Los ojos quedan **idénticos** (diferencia < 10⁻⁶ rad) con y sin la capa emocional | `sofiaV3.test.ts` |
| Al hablar con «calidez» los visemas siguen activos (> 0,3) y la sonrisa queda por debajo de la de reposo | `sofiaV3.test.ts` |
| La respiración (`idle_breathe`) sigue activa con una emoción encima | `sofiaV3.test.ts` |
| Los clips emocionales no entran en el mixer (8 acciones, ninguna `emotion_*`) | `sofiaV3.test.ts` |
| Transición calidez → preocupación sin saltos: cambio máximo por fotograma < 0,08 | `sofiaV3.test.ts` |

## 4. Avatar Studio: panel «Emociones (clips V3)»

- Seleccionar cada emoción (neutral + 7) e **intensidad del 0 al 100 %**.
- **«Reproducir clip completo»** (una vez) y **«Detener (vuelta a neutral)»**.
- **«Probar transición»**: origen (2,5 s) → destino (3 s) → vuelta a neutral, con el paso actual en el botón.
- Interruptor de la capa de clips (para comparar con y sin ella).
- Peso en vivo de cada emoción y clip activo, con su modo.
- **Comparar V2 y V3**: botón «Ver V2 (anterior)» / «Ver V3» en la barra superior y ambos modelos en la lista.
  - La comparación es alternando en el mismo visor para respetar la regla de **un solo lienzo 3D**.
  - Ver capturas 09 y 10.
- El reproductor de animación muestra solo los 8 clips de estado; los emocionales tienen su panel.

## 5. Pruebas

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint (0 avisos), Prettier | OK |
| Unitarios | **226/226**: 20 nuevos en `sofiaV3.test.ts` |
| E2E (Playwright + axe) | **65/65**: 9 nuevos en `e2e/sofiaV3.spec.ts` |
| Build + `verify-build` | OK |
| Registro completo | `review/0.2.4/checks.txt` |

Lo que prueban los tests nuevos:

- **Unitarios:**
  - los **15 clips con sus nombres exactos**, los 41 morphs y los 9 huesos;
  - la validación de seguridad del GLB, los metadatos de provisionalidad y la complejidad;
  - el registro V3/V2 y `assistants.ts`;
  - la capa emocional: conexión, intensidad, transiciones, vuelta a neutral, estado de error, «una vez», canales reservados y `reset`.
- **E2E:**
  - la sala **descarga `Sofia-v3.glb` y solo ese**;
  - V3 caída → **V2 se descarga y se anima**;
  - V3 y V2 caídas → **SVG**;
  - la conversación activa un clip emocional;
  - el panel del Studio: 15 clips, emociones, intensidad, «Detener», «una vez», transición y comparación V2/V3.

## 6. Errores encontrados (y corregidos)

1. **Conflictos de canales en los clips** (parpadeo incrustado, ojos y mandíbula). Se detectaron inspeccionando el archivo antes de integrarlo; ver §2.
2. **«Rebote» del clip «una vez»:** al terminar el clip, la capa sostenida volvía a mostrar la expresión al 100 % y la desvanecía. Ahora el peso queda a 0 al acabar.
3. **Cola de vuelta a neutral:** la emoción quedaba en un 1 % imperceptible durante muchos segundos y el Studio la seguía mostrando «activa». Ahora se corta por debajo del 2 %.
4. **El respaldo V2 nunca llegaba a dibujarse:** tras el error de V3, la red de seguridad del 3D se quedaba en estado de fallo. El panel decía «3D · respaldo V2», pero no se veía nada, y **un E2E inicial lo dio por bueno**. Se reinicia la red de seguridad al cambiar de modelo y el E2E ahora exige que V2 se descargue y se anime.
5. **Si fallaban V3 y V2, nunca se llegaba al SVG:** el segundo aviso de error llegaba con un estado antiguo y volvía a pedir el respaldo. Ahora se decide con una referencia inmediata.
6. **La pérdida del contexto WebGL intentaba cargar V2:** no es culpa del modelo. Ahora los fallos «fatales» (sin WebGL o contexto perdido) van directos al SVG.
7. **Fallo simulado en el Studio:** V3 y V2 compartían la URL falsa y la red de seguridad no se reiniciaba. Ahora se identifica por modelo y URL.
8. **Test intermitente** (mirada con micro-sacádicos aleatorios): ahora es determinista y la comparación es exacta.

## 7. Limitaciones y avisos (honestos)

- **77.728 triángulos superan el presupuesto High de la especificación** (≤ 40.000 para el modelo definitivo). Está dentro del límite técnico del motor (300.000), pero:
  - en High se renderizan ≈ 156.000 triángulos por fotograma (con sombras) frente a ≈ 43.000 con V2;
  - la memoria de GPU estimada es de ≈ 2,6 MB frente a ≈ 0,8 MB.
- **En el PC de desarrollo** (RTX 3060, DPR 1) V3 da 137–141 FPS frente a 143–149 con V2. **No es representativo de un portátil o un móvil, que no se han medido.** Recomendación: un LOD de V3 para Medium y Low.
- **V3 sigue siendo provisional** y procedural. Su generador (`scripts/avatar/sofia-v3.mjs`, citado en los metadatos) **no está en el repositorio**, así que no se puede regenerar desde aquí. Si se quiere reproducibilidad, conviene añadirlo.
- Los labios siguen siendo una aproximación desde el texto (sin audio).

## 8. Capturas

En `review/0.2.4/screenshots/`:

| Captura | Qué muestra |
|---|---|
| 01 | Studio, V3 neutral |
| 02–08 | Las 7 emociones (calidez, empatía, preocupación, interés, calma, atención y seriedad) al 75 % en primer plano |
| 09 | Comparación: V3 con calidez |
| 10 | Comparación: V2 con calidez |
| 11 | Sala: conversación con «Estoy muy triste…» → `emotion_empathy` activo mientras habla (panel de depuración) |
