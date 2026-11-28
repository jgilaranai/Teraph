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

## Estado actual (Desktop 0.1)

- Prototipo navegable y funcional en el navegador del ordenador.
- Conversaciones simuladas con `MockAIProvider`.
- Avatares SVG originales con estados y animaciones básicas.
- Datos de demostración ficticios en historial y memoria.
- TypeScript estricto, build y tests en verde.

## Pendiente

Ver [ROADMAP.md](ROADMAP.md): avatares 3D, IA real con backend propio, voz en tiempo real, cuentas y memoria real, y versión móvil.
