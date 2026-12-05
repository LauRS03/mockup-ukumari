(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Encuesta = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const OTRO = 'Otro';
  const GUIA_LOCAL = 'Guía local certificado';
  const GUIA_EXTERNO = 'Guía externo (de una agencia o de fuera de la zona)';
  const INDIFERENTE = 'Me es indiferente';

  const roles = [
    { id: 'visitante', label: 'Visitante / Turista de naturaleza', seccion: 'B' },
    { id: 'guia', label: 'Guía local / Vaquiano / Sabedor', seccion: 'C' },
    { id: 'funcionario', label: 'Funcionario / Aliado local', seccion: 'C' }
  ];

  // tipo: radio (una opción), checkbox (varias), texto (abierta). otro: agrega "Otro: ___".
  // horizontal: muestra las opciones en una fila (escalas cortas o de 0 a 10).
  const ATRACTIVO = ['1 – Nada atractivo', '2 – Poco atractivo', '3 – Moderadamente atractivo', '4 – Muy atractivo', '5 – Extremadamente atractivo'];
  const RECOMENDACION = ['0 – Nada probable', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10 – Muy probable'];

  const secciones = {
    B: {
      titulo: 'Sección B. Preguntas para visitantes',
      intro: 'Después de interactuar con el prototipo. Evalúa pertinencia, deseabilidad, facilidad de uso, confianza y viabilidad.',
      preguntas: [
        {
          n: 1,
          dimension: 'Pertinencia (proceso actual de reserva y línea base)',
          texto: '¿Cómo ha gestionado hasta ahora sus visitas a parques naturales y qué tan fácil o difícil le ha resultado?',
          campos: [
            { id: 'b1_mecanismo', tipo: 'radio', label: 'Mecanismo utilizado (marque el que más ha usado)', columna: 'B1 Mecanismo utilizado', otro: true, opciones: [
              'Directamente en la página o canales oficiales de Parques Nacionales',
              'A través de una agencia de viajes u operador turístico',
              'Contratando directamente a un guía local o a alguien de la comunidad',
              'Con un grupo, fundación o colectivo de excursionismo',
              'Llegué sin reserva previa'
            ] },
            { id: 'b1_facilidad', tipo: 'radio', label: 'Facilidad del proceso actual', columna: 'B1 Facilidad del proceso actual', opciones: [
              '1 – Muy difícil (trámites confusos, dispersos o imposibles de completar solo)',
              '2 – Difícil',
              '3 – Ni fácil ni difícil',
              '4 – Fácil',
              '5 – Muy fácil',
              'No conozco el proceso actual de registro'
            ] }
          ]
        },
        {
          n: 2,
          dimension: 'Pertinencia y deseabilidad (mejora frente al proceso actual)',
          texto: 'Pensando en lo que hoy implica reservar una visita a un parque como Chingaza (trámites, guías, pagos y pólizas), ¿cuánto mejora este prototipo la experiencia de planear y reservar?',
          campos: [
            { id: 'b2', tipo: 'radio', columna: 'B2 Mejora frente al proceso actual', opciones: [
              '1 – No mejora nada',
              '2 – Mejora poco',
              '3 – Mejora moderadamente',
              '4 – Mejora bastante',
              '5 – Mejora mucho',
              'No puedo comparar porque no conozco el proceso actual'
            ] }
          ]
        },
        {
          n: 3,
          dimension: 'Factibilidad (visibilidad del guía local y comportamiento de elección)',
          texto: 'Durante la prueba, ¿se fijó en la etiqueta de "guía local" y cómo eligió a su guía?',
          campos: [
            { id: 'b3_etiqueta', tipo: 'radio', label: '¿Notó la etiqueta de "guía local certificado"?', columna: 'B3 Notó la etiqueta de guía local', opciones: [
              'Sí, la vi de inmediato y entendí qué significa',
              'La vi, pero no tuve claro qué significa',
              'No la noté'
            ] },
            { id: 'b3_accion', tipo: 'radio', label: '¿Qué hizo con el guía que aparecía seleccionado?', columna: 'B3 Qué hizo con el guía seleccionado', opciones: [
              'Lo dejé tal como estaba, sin cambiarlo',
              'Lo cambié por otro guía',
              'Revisé varios perfiles antes de decidir'
            ] },
            { id: 'b3_motivos', tipo: 'checkbox', label: '¿Qué le llevó a elegir o mantener a ese guía? (Puede marcar varias)', columna: 'B3 Motivos para elegir al guía', otro: true, opciones: [
              'La etiqueta de guía local / certificado',
              'Su presentación o perfil personal (Conoce sobre mí)',
              'Su foto',
              'Sus calificaciones por tema o los comentarios',
              'El precio',
              'Su experiencia o especialidad (aves, oso andino, fotografía, etc.)',
              'Su turno o disponibilidad en la fecha que quería'
            ] }
          ]
        },
        {
          n: 4,
          dimension: 'Deseabilidad (propuesta de valor)',
          texto: '¿Qué tan atractivo le resulta cada uno de estos aspectos de la plataforma?',
          campos: [
            { id: 'b4_guia', tipo: 'radio', horizontal: true, label: 'Poder elegir directamente a un guía local o sabedor certificado', columna: 'B4a Atractivo: elegir guía local', opciones: ATRACTIVO },
            { id: 'b4_calificaciones', tipo: 'radio', horizontal: true, label: 'Ver calificaciones por tema y comentarios de otros visitantes', columna: 'B4b Atractivo: calificaciones y comentarios', opciones: ATRACTIVO },
            { id: 'b4_pago', tipo: 'radio', horizontal: true, label: 'Saber que el pago de la guianza llega directo a la comunidad, sin intermediarios', columna: 'B4c Atractivo: pago directo a la comunidad', opciones: ATRACTIVO }
          ]
        },
        {
          n: 5,
          dimension: 'Factibilidad (usabilidad y experiencia en el prototipo)',
          texto: 'Durante la prueba del prototipo (elegir sendero, revisar cupos, seleccionar guía y simular reserva/pago), ¿qué tan fácil y claro fue completar el proceso?',
          campos: [
            { id: 'b5', tipo: 'radio', columna: 'B5 Facilidad del prototipo', opciones: [
              '1 – Muy confuso / No logré completarlo sin ayuda',
              '2 – Algo confuso en varios pasos',
              '3 – Aceptable, pero con pasos poco claros',
              '4 – Fácil e intuitivo en la mayoría de pasos',
              '5 – Totalmente claro, rápido y sin fricciones'
            ] }
          ]
        },
        {
          n: '6a',
          dimension: 'Preferencia de guía (local o externo)',
          texto: 'Si pudiera elegir, ¿con qué tipo de guía ingresaría?',
          campos: [
            { id: 'b6a', tipo: 'radio', columna: 'B6a Tipo de guía con el que ingresaría', opciones: [GUIA_LOCAL, GUIA_EXTERNO, INDIFERENTE, 'Depende de otros factores'] }
          ]
        },
        {
          n: '6b',
          texto: '¿Qué motivos pesaron en su respuesta a la pregunta 6a?',
          campos: [
            { id: 'b6b', tipo: 'checkbox', label: 'Puede marcar varios', columna: 'B6b Motivo de la elección de guía', otro: true, opciones: [
              'Conocimiento del territorio, la fauna o la cultura local',
              'Apoyar a la comunidad local',
              'Costo',
              'Seguridad o confianza',
              'Idioma'
            ] }
          ]
        },
        {
          n: 7,
          dimension: 'Viabilidad (desglose y percepción del precio)',
          texto: 'Sobre el resumen "¿A dónde va tu pago?":',
          campos: [
            { id: 'b7_claridad', tipo: 'radio', label: '¿Le quedó claro quién recibe cada parte de su pago y para qué es?', columna: 'B7a Claridad del desglose del pago', opciones: [
              'Sí, totalmente claro',
              'En parte',
              'No me quedó claro',
              'No lo revisé'
            ] },
            { id: 'b7_precio', tipo: 'radio', label: 'Viendo el desglose, el precio total le parece…', columna: 'B7b Percepción del precio total', opciones: [
              'Barato para lo que incluye',
              'Justo',
              'Caro',
              'Muy caro: no lo pagaría'
            ] }
          ]
        },
        {
          n: 8,
          dimension: 'Expectativas (ver al oso andino)',
          texto: 'Sobre la posibilidad de ver al oso andino:',
          campos: [
            { id: 'b8_esperaba', tipo: 'radio', label: 'Antes de usar la plataforma, ¿esperaba ver al oso andino en su visita?', columna: 'B8a Esperaba ver al oso', opciones: [
              'Sí, esperaba verlo',
              'Tenía alguna esperanza',
              'No lo esperaba'
            ] },
            { id: 'b8_ganas', tipo: 'radio', label: 'Saber que verlo es poco frecuente y que lo probable es encontrar sus rastros, ¿cambia sus ganas de ir?', columna: 'B8b Efecto de saber que es poco probable verlo', opciones: [
              'Me dan más ganas: me interesa conocer sus rastros',
              'No cambia mis ganas',
              'Me dan menos ganas',
              'Ya no iría'
            ] }
          ]
        },
        {
          n: 9,
          dimension: 'Confianza',
          texto: '¿Qué tanto confiaría en reservar su visita por esta plataforma y qué le genera esa confianza?',
          campos: [
            { id: 'b9_nivel', tipo: 'radio', horizontal: true, label: 'Nivel de confianza', columna: 'B9a Nivel de confianza', opciones: [
              '1 – Nada', '2 – Poca', '3 – Moderada', '4 – Bastante', '5 – Total'
            ] },
            { id: 'b9_fuentes', tipo: 'checkbox', label: '¿Qué le generó más confianza? (Puede marcar varias)', columna: 'B9b Qué le genera confianza', otro: true, opciones: [
              'Las calificaciones por tema de los guías',
              'Los comentarios de otros visitantes',
              'El perfil "Conoce sobre mí" de cada guía',
              'Saber qué pasa si el guía no puede asistir',
              'La póliza incluida y lo que cubre',
              'El desglose de a dónde va cada pago',
              'El respaldo de Parques Nacionales Naturales',
              'Nada en particular'
            ] }
          ]
        },
        {
          n: 10,
          dimension: 'Intención de uso',
          texto: 'Pensando en una próxima visita a un parque natural:',
          campos: [
            { id: 'b10_usaria', tipo: 'radio', label: '¿Usaría esta plataforma para reservarla?', columna: 'B10a Usaría la plataforma', opciones: [
              'Sí, seguro',
              'Probablemente sí',
              'No estoy seguro(a)',
              'Probablemente no',
              'No'
            ] },
            { id: 'b10_recomienda', tipo: 'radio', horizontal: true, label: '¿Qué tan probable es que la recomiende a un amigo o familiar? (0 a 10)', columna: 'B10b Recomendación (0 a 10)', opciones: RECOMENDACION }
          ]
        },
        {
          n: 11,
          dimension: 'Hallazgos críticos / qué no funcionó (honestidad de evidencia)',
          texto: '¿Qué parte del prototipo o de la propuesta le generó desconfianza, confusión o le pareció poco realista (por ejemplo: señal de internet en el páramo, pólizas, precios o la salida compartida)?',
          campos: [{ id: 'b11', tipo: 'texto', columna: 'B11 Desconfianza, confusión o poco realista' }]
        }
      ]
    },
    C: {
      titulo: 'Sección C. Preguntas para guías locales, vaquianos y sabedores',
      intro: 'Evalúa pertinencia comunitaria, factibilidad operativa en territorio y viabilidad económica.',
      preguntas: [
        {
          n: 12,
          dimension: 'Pertinencia y viabilidad (asignación de turnos y certificación)',
          texto: '¿Qué tan de acuerdo está con esta afirmación? "La rotación de turnos y la certificación de saberes locales reparten de forma justa los ingresos entre los guías del territorio."',
          campos: [
            { id: 'c12', tipo: 'radio', columna: 'C12 La rotación reparte de forma justa', opciones: [
              '1 – Totalmente en desacuerdo',
              '2 – En desacuerdo',
              '3 – Ni de acuerdo ni en desacuerdo',
              '4 – De acuerdo',
              '5 – Totalmente de acuerdo',
              'No conozco lo suficiente para opinar'
            ] }
          ]
        },
        {
          n: 13,
          dimension: 'Factibilidad operativa (conectividad y registro de datos en ruta)',
          texto: 'En las condiciones reales de campo en Chingaza (señal móvil intermitente, clima, tiempos de recorrido), ¿qué tan viable es usar el celular para confirmar reservas y registrar huellas o rastros del oso?',
          campos: [
            { id: 'c13', tipo: 'radio', columna: 'C13 Viabilidad del celular en campo', opciones: [
              'Muy difícil: casi no hay señal o no todos manejan aplicaciones móviles',
              'Posible solo si la aplicación funciona sin internet (modo offline) y es muy sencilla',
              'Totalmente viable tal como está planteado en el prototipo'
            ] }
          ]
        },
        {
          n: 14,
          dimension: 'Hallazgos críticos / riesgos desde el territorio',
          texto: '¿Qué condición o regla considera indispensable ajustar para que este modelo funcione en la práctica y no genere conflictos entre guías, comunidad o Parques Nacionales?',
          campos: [{ id: 'c14', tipo: 'texto', columna: 'C14 Regla indispensable a ajustar' }]
        }
      ]
    }
  };

  const BASE = ['Fecha y hora de registro', 'ID encuesta', 'Fecha de aplicación', 'N.º de reserva', 'Nombre del actor', 'Rol del actor', 'Sección respondida', 'Autorización de datos (Ley 1581)'];

  function campos() {
    return ['B', 'C'].flatMap((s) => secciones[s].preguntas.flatMap((p) => p.campos));
  }

  function encabezados() {
    return [...BASE, ...campos().flatMap((c) => (c.otro ? [c.columna, c.columna + ' (otro)'] : [c.columna]))];
  }

  const txt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // Una pregunta con "si" solo aplica cuando la respuesta indicada está entre los valores dados.
  const aplica = (p, r) => !p.si || p.si.valores.includes((r || {})[p.si.campo]);

  function validar(b, hoy) {
    const e = [];
    const rol = roles.find((r) => r.id === b.rol);
    if (!rol) e.push('Elige el rol del actor.');
    if (txt(b.nombre, 120).length < 2) e.push('Escribe el nombre del actor.');
    if (typeof b.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.fecha) || isNaN(Date.parse(b.fecha + 'T12:00:00Z'))) e.push('La fecha no es válida.');
    else if (hoy && b.fecha > hoy) e.push('La fecha no puede ser futura.');
    if (b.reserva !== undefined && b.reserva !== null && !(Number.isInteger(b.reserva) && b.reserva > 0)) e.push('El número de reserva no es válido.');
    if (b.autorizaDatos !== true) e.push('Debes autorizar el tratamiento de datos personales.');
    if (!rol) return e;

    const r = b.respuestas && typeof b.respuestas === 'object' ? b.respuestas : {};
    for (const p of secciones[rol.seccion].preguntas) {
      if (!aplica(p, r)) continue;
      for (const c of p.campos) {
        const v = r[c.id];
        const validas = c.otro ? [...c.opciones, OTRO] : c.opciones;
        const quien = `Pregunta ${p.n}${p.campos.length > 1 ? ` (${c.label.replace(/\s*\(.*\)$/, '')})` : ''}`;
        if (c.tipo === 'radio') {
          if (!validas.includes(v)) e.push(`${quien}: elige una opción.`);
          else if (v === OTRO && !txt(r[c.id + '_otro'], 200)) e.push(`${quien}: escribe cuál es la otra opción.`);
        } else if (c.tipo === 'checkbox') {
          if (!Array.isArray(v) || !v.length) e.push(`${quien}: marca al menos una opción.`);
          else if (!v.every((x) => validas.includes(x))) e.push(`${quien}: hay opciones no válidas.`);
          else if (v.includes(OTRO) && !txt(r[c.id + '_otro'], 200)) e.push(`${quien}: escribe cuál es la otra opción.`);
        } else if (v !== undefined && typeof v !== 'string') {
          e.push(`${quien}: la respuesta no es válida.`);
        }
      }
    }
    return e;
  }

  function fila(b, { registro, id }) {
    const rol = roles.find((x) => x.id === b.rol);
    const r = b.respuestas || {};
    const activos = new Set(secciones[rol.seccion].preguntas.filter((p) => aplica(p, r)).flatMap((p) => p.campos.map((c) => c.id)));
    const valores = campos().flatMap((c) => {
      if (!activos.has(c.id)) return c.otro ? ['', ''] : [''];
      const v = c.tipo === 'checkbox' ? (r[c.id] || []).join('; ') : c.tipo === 'texto' ? txt(r[c.id], 2000) : r[c.id];
      const conOtro = c.tipo === 'checkbox' ? (r[c.id] || []).includes(OTRO) : r[c.id] === OTRO;
      return c.otro ? [v, conOtro ? txt(r[c.id + '_otro'], 200) : ''] : [v];
    });
    return [
      registro, id, b.fecha, b.reserva || '', txt(b.nombre, 120), rol.label,
      secciones[rol.seccion].titulo.split('.')[0], 'Sí',
      ...valores
    ];
  }

  return { OTRO, roles, secciones, encabezados, validar, fila, aplica };
});
