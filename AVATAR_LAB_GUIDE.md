# AVATAR_LAB_GUIDE — Guía del Avatar Lab (TERAPH 0.2.0)

El **Avatar Lab** es una pantalla de **desarrollo** para evaluar los avatares sin mantener una conversación. Sirve para que el equipo (y JARVIS) revise el motor 3D y el personaje de Sofía estado por estado.

> Solo existe en modo desarrollo (`npm run dev`). La ruta se registra con `import.meta.env.DEV` y **no está en la build de producción**; el registro `review/0.2/checks.txt` lo verifica con 0 archivos.

## Cómo abrirlo

```bash
npm install
npm run dev
# → http://localhost:5200/lab/avatares   (o «Avatar Lab · dev» en el menú lateral)
```

Requisitos: un navegador con WebGL (Chrome, Edge, Firefox o Safari recientes). Sin WebGL, el Lab muestra el avatar SVG y la depuración explica el motivo.

## Disposición

| Zona | Contenido |
|---|---|
| Escenario (izquierda) | Avatar sobre el entorno «sala de calma» (fondo 2D + profundidad 3D). En modo comparación se ven SVG y 3D lado a lado |
| Panel de depuración (abajo a la derecha) | Renderizador, estado, emoción, visema activo, apertura de boca, animaciones activas, perfil de movimiento, calidad/DPR, FPS, *draw calls*, triángulos y pausa |
| Controles (derecha) | Ver tabla siguiente |

## Controles

| Grupo | Control | Qué prueba |
|---|---|---|
| Personaje | Selector | Sofía tiene modelo 3D (prototipo); los otros cinco son **solo SVG** en esta fase |
| | Renderizado 3D | Activar o desactivar el motor 3D |
| | Comparar SVG y 3D | Ambos renderizadores lado a lado con los mismos parámetros |
| | Simular fallo de carga | Pide un GLB inexistente: el motor debe **volver al SVG automáticamente**; al desactivarlo, reintenta el 3D |
| Estado conversacional | idle · listening · thinking · speaking · error | Capa de animación por estado (`listen_lean`, `think_look`, `talk_gesture_*`, `concern_settle`) y expresión facial |
| Emoción | 8 emociones + intensidad 0–1 | Mezcla discreta con la expresión del estado (`resolveExpression` → `expressionToBlendshapes`) |
| | Asentir (reacción) | Clip `nod_small` (lo que ocurre cuando el avatar capta una emoción nueva) |
| Animaciones | Un botón por clip | Reproduce cualquiera de los 8 clips una vez, encima del estado actual |
| Parpadeo | Automático / Parpadear ahora | Parpadeo procedural (3–6 s, cierre ~120 ms) |
| Labios | Visema manual | Fija uno de los 15 visemas para inspeccionar su forma |
| | Frase de prueba + «Decir frase» | Simula una respuesta en streaming: visemas generados **a partir del texto** con `textToVisemes()` |
| Iluminación | Calma · Neutra · Contraste | Tres preajustes de luz |
| Cámara | Busto / Primer plano · distancia · altura · giro | Encuadre y órbita alrededor del personaje |
| Rendimiento | High · Medium · Low | Presupuestos de render (DPR máx. 2 / 1,5 / 1; antialias; profundidad) |
| | Bajada automática de calidad | Si la media cae por debajo de 45 FPS (High) o 40 FPS (Medium) durante 3 s, baja un nivel. Nunca sube sola |
| | Movimiento reducido | Solo parpadeo y labios (sin respiración, gestos ni balanceo) |
| | Depuración | Mostrar u ocultar el panel |
| | Restablecer | Vuelve a los valores iniciales |

## Qué evaluar (lista de comprobación)

1. **Carga y fallback:** el 3D aparece tras un breve fundido desde el SVG. «Simular fallo de carga» → SVG con motivo visible → desactivar → vuelve el 3D.
2. **Estados:** cada uno se distingue y la transición dura unos 0,35 s, sin saltos.
3. **Emociones:** discretas y legibles: calidez (ojos que sonríen), empatía (cejas inclinadas y cabeza ladeada), preocupación (interior de las cejas elevado), interés (ceja asimétrica y giro de cabeza).
4. **Parpadeo:** natural, no sincronizado entre repeticiones.
5. **Visemas:** `aa` abre y deja ver los dientes, `O`/`U` redondean, `PP` cierra los labios, `I`/`E` estiran.
6. **Mirada:** los ojos siguen a la cámara con micro-sacádicos; en *thinking* miran hacia arriba.
7. **Movimiento reducido:** el panel indica «reducido (solo parpadeo y labios)».
8. **Calidad Low:** «low · DPR 1».

## Métricas: cómo interpretarlas

- Proceden de `renderer.info` de Three.js (*draw calls*, triángulos) y de una media de los tiempos de fotograma (FPS, ms).
- **No son resultados de rendimiento:** dependen del equipo, del navegador y de si se usa GPU. En Chrome *headless* (pruebas automáticas y capturas) el renderizado es por software y las cifras **no son representativas**. Por eso este proyecto **no publica mediciones de FPS** como resultado de la fase.
- Para medir de verdad: abrir el Lab en un navegador normal, calidad High, sin depuración del navegador abierta, y observar FPS durante 30 s en *idle* y en *speaking*.

## Depuración en la sala de conversación

`http://localhost:5200/sala/sofia?avatarDebug=1` muestra el mismo panel durante una conversación real (simulada).

## Limitaciones conocidas

- El personaje es un **modelo provisional procedural**; no es el diseño artístico final (ver `AVATAR_ASSET_REPORT.md`).
- **Los labios no están sincronizados con audio:** los visemas son una aproximación a partir del texto, a unos 12 visemas por segundo.
- El personaje es un busto sin brazos, así que los «gestos» son de torso, cuello y cabeza.
