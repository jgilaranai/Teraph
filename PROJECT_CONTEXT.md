# Contexto del proyecto TERAPH

## Visión

TERAPH es un ecosistema de asistentes virtuales especializados, cada uno con personaje animado, personalidad, voz y conocimientos propios. El usuario no habla con «un chatbot», sino con **su equipo**: Sofía para el bienestar, Adrián para dudas legales, Héctor para seguridad, Elena para salud, Daniel para finanzas y Nora para organizarse.

La experiencia combina una **videollamada con un personaje animado** y una **conversación de IA**.

## Público y tono

Usuarios adultos que buscan orientación cercana y fiable. La estética es premium, minimalista, futurista y humana, con referencias a Apple y Linear. Se evitan la apariencia infantil, el exceso de neones o degradados y el aspecto de panel administrativo.

## Restricciones

- **Económicas:** la fase 01 cuesta 0 €. No se contratan servicios ni se hacen llamadas de pago. Cualquier gasto futuro requiere autorización previa.
- **Seguridad:** no se guardan claves de API en el frontend ni datos personales sensibles reales. La memoria es solo de demostración.
- **Ética:** todos los personajes se identifican como IA. Las respuestas simuladas se marcan como tales. Nada de lo que dicen es asesoramiento profesional. Héctor nunca se hace pasar por policía. Ante una emergencia se remite al 112 (y al 024 en el caso de Sofía).
- **Técnicas:** la arquitectura debe permitir la versión móvil (Capacitor/PWA) sin reconstruir la app.

## Estado actual (Desktop 0.2.4)

- Prototipo navegable en **modo demostración** (no desactivable): respuestas y micrófono simulados.
- Avatares SVG originales con estados, emociones discretas y animaciones básicas.
- **TERAPH 3D ENGINE** (Three.js + React Three Fiber), modular y reutilizable ([ENGINE_ARCHITECTURE.md](ENGINE_ARCHITECTURE.md)), con Sofía como **modelo provisional** procedural. El personaje definitivo necesita un artista 3D ([MODEL_CREATION_GUIDE.md](MODEL_CREATION_GUIDE.md)). Avatar Studio para evaluarlo (solo desarrollo).
- **Estudio de personajes:** el usuario crea personajes propios (aspecto y carácter) sobre uno de los seis roles y **conversa con ellos**. Heredan sus respuestas, límites y privacidad.
- Las conversaciones de demostración son inmutables (corrección de la auditoría 0.1.2, 87/100).
- **Privacidad:** las conversaciones con Sofía, Adrián y Elena nunca se guardan; el historial es desactivable con borrado inmediato; existe un borrado total de datos.
- **Seguridad:** detector de riesgo independiente con recursos de ayuda (112 / 024 / 016).
- Calidad: TypeScript estricto, ESLint, Prettier, 226 tests unitarios y de componentes, 65 E2E y WCAG AA sin violaciones graves (axe).
- Auditoría JARVIS de la 0.1.1 (78/100) atendida: ver [JARVIS_AUDIT_RESPONSE.md](JARVIS_AUDIT_RESPONSE.md).

## Pendiente

Ver [ROADMAP.md](ROADMAP.md): avatares 3D, IA real con backend propio, voz en tiempo real, cuentas y memoria real, y versión móvil.
