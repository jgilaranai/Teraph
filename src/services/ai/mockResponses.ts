import type { AssistantId } from '@/core/types'

/**
 * Banco de respuestas de demostración.
 * Cada regla asocia palabras clave a una respuesta; si nada coincide se usa un fallback.
 * Estas respuestas son SIMULACIONES y no constituyen asesoramiento profesional.
 */
export interface MockRule {
  keywords: string[]
  reply: string
}

export interface MockBank {
  rules: MockRule[]
  fallbacks: string[]
}

export const MOCK_BANKS: Record<AssistantId, MockBank> = {
  sofia: {
    rules: [
      {
        keywords: ['respira', 'respiración', 'ejercicio'],
        reply:
          'Probemos la respiración 4-7-8. Inhala por la nariz contando hasta cuatro, mantén el aire siete segundos y suéltalo despacio por la boca durante ocho. Repite cuatro veces. Fíjate en cómo los hombros bajan un poco en cada ciclo.',
      },
      {
        keywords: ['estrés', 'estres', 'agobi', 'estresad'],
        reply:
          'Gracias por contármelo. El estrés suele ser una señal de que estás sosteniendo mucho a la vez. Te propongo algo sencillo: escribe tres cosas que te preocupan y marca cuál depende de ti hoy. Empezar por una sola ya reduce la sensación de peso.',
      },
      {
        keywords: ['dormir', 'sueño', 'insomnio', 'ansiedad'],
        reply:
          'Cuando la ansiedad aparece de noche, ayuda crear una pequeña rutina de cierre: luz tenue, pantallas fuera media hora antes y anotar en un papel lo que te ronda la cabeza para "dejarlo aparcado" hasta mañana.',
      },
      {
        keywords: ['trabajo', 'desconectar'],
        reply:
          'Desconectar cuesta cuando el trabajo no tiene un final claro. Un ritual de salida ayuda: cerrar la sesión, apuntar la primera tarea de mañana y hacer algo físico, como caminar diez minutos. Le dice a tu cuerpo que la jornada terminó.',
      },
    ],
    fallbacks: [
      'Te escucho. Lo que sientes tiene sentido. ¿Quieres contarme un poco más sobre cuándo empezó?',
      'Gracias por compartirlo conmigo. Vamos paso a paso: ¿qué es lo que más te pesa ahora mismo?',
    ],
  },
  adrian: {
    rules: [
      {
        keywords: ['fianza', 'casero', 'alquiler', 'arrendador'],
        reply:
          'Con carácter general, al terminar el alquiler el arrendador debe devolver la fianza salvo que existan daños o deudas justificadas. Te recomiendo reunir el contrato, fotos del estado de la vivienda y los justificantes de pago, y enviar primero una reclamación por escrito con acuse de recibo.',
      },
      {
        keywords: ['compra', 'online', 'defectuos', 'devolución', 'reclamo', 'reclamar'],
        reply:
          'Como consumidor tienes derecho a la garantía legal cuando un producto no es conforme. El primer paso es reclamar al vendedor por escrito. Si no responde, puedes acudir a la oficina de consumo de tu comunidad o a la plataforma europea de resolución de litigios online.',
      },
      {
        keywords: ['contrato', 'trabajo', 'laboral'],
        reply:
          'Un contrato de trabajo suele recoger la identidad de las partes, la fecha de inicio, la duración, la categoría profesional, la jornada, el salario y el convenio aplicable. Revisa especialmente el periodo de prueba y las condiciones de la jornada.',
      },
      {
        keywords: ['hoja de reclamaciones', 'reclamaciones'],
        reply:
          'La hoja de reclamaciones es un documento oficial que los establecimientos deben facilitar cuando se solicita. Rellénala allí mismo: una copia se queda en el comercio, otra es para ti y otra la presentas ante la administración de consumo.',
      },
    ],
    fallbacks: [
      'Para orientarte mejor necesito algo más de contexto: ¿en qué país o comunidad ocurre y qué documentos tienes?',
      'Entiendo la situación. En términos generales, lo primero es dejar constancia por escrito. ¿Quieres que repasemos los pasos?',
    ],
  },
  hector: {
    rules: [
      {
        keywords: ['estafa', 'sms', 'phishing', 'mensaje', 'fraude'],
        reply:
          'No pulses enlaces ni respondas a ese mensaje. Ninguna entidad seria te pedirá claves por SMS. Si ya introdujiste datos, llama a tu banco por su número oficial y bloquea la tarjeta. Después guarda capturas y denúncialo; además puedes consultar al servicio 017 de ciberseguridad.',
      },
      {
        keywords: ['vacaciones', 'casa', 'hogar', 'robo'],
        reply:
          'Antes de irte: no lo anuncies en redes, pide a alguien de confianza que recoja el correo, usa temporizadores de luz y revisa que puertas y ventanas cierran bien. Un hogar que parece habitado es menos atractivo para los intrusos.',
      },
      {
        keywords: ['denuncia', 'denunciar'],
        reply:
          'Puedes presentar una denuncia en cualquier comisaría o cuartel, y algunos delitos leves también por los canales oficiales en línea. Lleva tu documento de identidad y toda la información que tengas: fechas, capturas y descripciones.',
      },
      {
        keywords: ['noche', 'calle', 'volver'],
        reply:
          'Elige rutas iluminadas y concurridas, comparte tu ubicación con alguien de confianza y lleva el móvil cargado. Si notas que alguien te sigue, entra en un establecimiento abierto y, si te sientes en peligro, llama al 112.',
      },
    ],
    fallbacks: [
      'Entendido. Vamos con calma: ¿estás en un lugar seguro ahora mismo? Si hay peligro inmediato, llama al 112.',
      'Te ayudo a valorar la situación. Cuéntame qué ha pasado y cuándo, sin dar datos personales sensibles.',
    ],
  },
  elena: {
    rules: [
      {
        keywords: ['colesterol'],
        reply:
          'El colesterol es una grasa necesaria para el cuerpo, pero en niveles altos puede acumularse en las arterias. Suele relacionarse con la alimentación, la actividad física y la genética. Tu médico es quien debe interpretar tus análisis y decidir si hace falta algún tratamiento.',
      },
      {
        keywords: ['cita', 'consulta', 'médico', 'preparar'],
        reply:
          'Para aprovechar la consulta: apunta tus síntomas con fechas, lleva la lista de medicamentos que tomas y prepara dos o tres preguntas prioritarias. Al final, pide que te repitan las indicaciones si algo no ha quedado claro.',
      },
      {
        keywords: ['agua', 'hidrat', 'beber'],
        reply:
          'Las necesidades de agua varían según la edad, el clima y la actividad. Como orientación general, muchas personas adultas necesitan entre 1,5 y 2 litros diarios entre bebidas y alimentos. La sed y el color de la orina son buenas señales para guiarte.',
      },
      {
        keywords: ['descanso', 'dormir', 'sueño'],
        reply:
          'Mantener horarios regulares, cenar ligero, limitar la cafeína por la tarde y reducir las pantallas antes de dormir ayuda a mejorar el descanso. Si el insomnio se prolonga, coméntalo con tu médico.',
      },
    ],
    fallbacks: [
      'Puedo darte información general. ¿Desde cuándo notas lo que me cuentas? Si es intenso o repentino, acude a urgencias o llama al 112.',
      'Es una buena pregunta para comentar también con tu médico. Mientras tanto, te explico lo básico, ¿te parece?',
    ],
  },
  daniel: {
    rules: [
      {
        keywords: ['presupuesto', 'mensual', 'gastos'],
        reply:
          'Empecemos simple: anota tus ingresos netos del mes y separa los gastos en fijos (alquiler, suministros), variables (comida, transporte) y ocio. Con un mes de registro real tendrás una foto honesta para ajustar.',
      },
      {
        keywords: ['50/30/20', '50', 'regla'],
        reply:
          'La regla 50/30/20 reparte tus ingresos netos así: 50 % para necesidades, 30 % para deseos y 20 % para ahorro o deudas. Es una guía orientativa: si vives en una ciudad cara, quizá tengas que ajustar los porcentajes.',
      },
      {
        keywords: ['emergencia', 'fondo', 'ahorro', 'ahorrar'],
        reply:
          'Un fondo de emergencia suele cubrir entre tres y seis meses de gastos esenciales. Empieza con una meta pequeña, por ejemplo 500 €, y automatiza una transferencia el día que cobras. Guárdalo en un lugar separado de tu cuenta diaria.',
      },
      {
        keywords: ['tin', 'tae', 'interés'],
        reply:
          'El TIN es el tipo de interés nominal que se aplica al dinero. La TAE incluye además las comisiones y la frecuencia de pago, por eso sirve mejor para comparar productos entre sí.',
      },
    ],
    fallbacks: [
      'Vamos a ordenarlo. ¿Cuál es tu objetivo principal ahora: ahorrar, controlar gastos o reducir deudas?',
      'Buena pregunta. Antes de entrar en detalle, ¿tienes una idea aproximada de tus ingresos y gastos fijos mensuales?',
    ],
  },
  nora: {
    rules: [
      {
        keywords: ['semana', 'planificar', 'planifica'],
        reply:
          'Propuesta rápida: el lunes, define tres objetivos para la semana. Bloquea en tu agenda dos franjas de trabajo profundo y deja el viernes por la tarde para revisar lo pendiente. ¿Me dices tus tres objetivos y los repartimos?',
      },
      {
        keywords: ['priorizo', 'priorizar', 'tareas', 'demasiadas'],
        reply:
          'Probemos la matriz de Eisenhower: separa lo urgente e importante (hazlo hoy), lo importante pero no urgente (planifícalo), lo urgente pero no importante (delégalo) y el resto (descártalo). Normalmente libera bastante espacio mental.',
      },
      {
        keywords: ['reunión', 'reunion', 'guion'],
        reply:
          'Estructura de reunión en cuatro bloques: objetivo en una frase, contexto en dos minutos, decisiones que necesitas y próximos pasos con responsable y fecha. Envía el guion antes y la reunión será más corta.',
      },
      {
        keywords: ['rutina', 'mañana', 'hábito'],
        reply:
          'Una rutina de mañana realista: agua y luz natural al levantarte, cinco minutos para revisar tus tres prioridades del día y la tarea más exigente antes de abrir el correo. Pequeña y constante funciona mejor que perfecta.',
      },
    ],
    fallbacks: [
      'Perfecto, me pongo con ello. ¿Para cuándo lo necesitas y cuánto tiempo puedes dedicarle?',
      'Lo apunto. Para organizarlo bien, ¿qué es lo más importante que tiene que salir esta semana?',
    ],
  },
}

export function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** Regla cuyas palabras clave mejor encajan con el texto (o undefined). */
export function matchMockRule(assistantId: AssistantId, userText: string): MockRule | undefined {
  const text = normalize(userText)
  let best: MockRule | undefined
  let bestScore = 0
  for (const rule of MOCK_BANKS[assistantId].rules) {
    const score = rule.keywords.reduce((acc, k) => (text.includes(normalize(k)) ? acc + k.length : acc), 0)
    if (score > bestScore) {
      best = rule
      bestScore = score
    }
  }
  return best
}

/** Selecciona la respuesta simulada más adecuada para el último mensaje. */
export function pickMockReply(assistantId: AssistantId, userText: string, turn: number): string {
  const rule = matchMockRule(assistantId, userText)
  if (rule) return rule.reply
  const bank = MOCK_BANKS[assistantId]
  return bank.fallbacks[turn % bank.fallbacks.length] ?? bank.fallbacks[0] ?? ''
}
