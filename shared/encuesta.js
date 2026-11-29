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
  const secciones = {
    B: {
      titulo: 'Sección B. Preguntas para visitantes',
      intro: 'Después de interactuar con el prototipo. Evalúa deseabilidad, pertinencia, factibilidad de uso y viabilidad de pago.',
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
          dimension: 'Pertinencia y deseabilidad (ajuste al problema real y mejora frente al proceso actual)',
          texto: 'Pensando en los problemas que ha tenido o conoce al reservar visitas a parques naturales como Chingaza (trámites dispersos, dudas sobre guías, pagos o pólizas), ¿qué tanto mejora este prototipo la experiencia de planear y reservar su visita frente a como lo hace hoy?',
          campos: [
            { id: 'b2', tipo: 'radio', columna: 'B2 Mejora frente al proceso actual', opciones: [
              '1 – No resuelve mis problemas reales; prefiero el proceso actual',
              '2 – Mejora muy poco',
              '3 – Resuelve parcialmente, pero faltan cosas clave',
              '4 – Resuelve bastante bien los obstáculos principales',
              '5 – Resuelve exactamente lo que hoy hace difícil la reserva: reunir todo en un solo lugar cambia la forma de reservar',
              'No puedo comparar porque no conozco el proceso actual de reserva'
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
              'Su historia o perfil personal',
              'Su foto',
              'El precio',
              'Su experiencia o especialidad (aves, oso andino, fotografía, etc.)',
              'Disponibilidad en la fecha que quería'
            ] }
          ]
        },
        {
          n: 4,
          dimension: 'Deseabilidad (propuesta de valor y conexión local)',
          texto: '¿Qué tan atractivo resulta para usted poder elegir directamente a un guía local o sabedor certificado, ver las calificaciones y comentarios de otros visitantes, y saber que su pago apoya la conservación del oso andino?',
          campos: [
            { id: 'b4', tipo: 'radio', columna: 'B4 Atractivo de la propuesta', opciones: [
              '1 – Nada atractivo (me es indiferente quién guíe)',
              '2 – Poco atractivo',
              '3 – Moderadamente atractivo',
              '4 – Muy atractivo',
              '5 – Es el principal motivo por el que usaría esta plataforma'
            ] }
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
          dimension: 'Viabilidad (disposición de pago y regla del 20 % adicional)',
          texto: 'Si pudiera elegir, ¿con qué tipo de guía ingresaría?',
          campos: [
            { id: 'b6a', tipo: 'radio', columna: 'B6a Tipo de guía con el que ingresaría', opciones: [GUIA_LOCAL, GUIA_EXTERNO, INDIFERENTE, 'Depende de otros factores'] }
          ]
        },
        {
          n: '6b',
          si: { campo: 'b6a', valores: [GUIA_EXTERNO, INDIFERENTE] },
          texto: 'Al ingresar con guía externo se aplica un recargo del 20 % (por ejemplo, $20.000 por cada $100.000) para el fondo de conservación del oso andino. ¿Estaría dispuesto(a) a pagarlo?',
          campos: [
            { id: 'b6b', tipo: 'radio', columna: 'B6b Disposición a pagar el recargo del 20 %', opciones: ['Sí', 'Sí, si se informa en qué se invierte', 'No', 'No sé'] }
          ]
        },
        {
          n: '6c',
          texto: '¿Qué motivos pesaron en su respuesta a la pregunta 6a?',
          campos: [
            { id: 'b6c', tipo: 'checkbox', label: 'Puede marcar varios', columna: 'B6c Motivo de la elección de guía', otro: true, opciones: [
              'Conocimiento del territorio, la fauna o la cultura local',
              'Apoyar a la comunidad local',
              'Costo',
              'Seguridad o confianza'
            ] }
          ]
        },
        {
          n: 7,
          dimension: 'Hallazgos críticos / qué no funcionó (honestidad de evidencia)',
          texto: '¿Qué parte del prototipo o de la propuesta le generó desconfianza, confusión o le pareció poco realista (por ejemplo: señal de internet en el páramo, expectativas de ver el oso, pólizas o precios)?',
          campos: [{ id: 'b7', tipo: 'texto', columna: 'B7 Desconfianza, confusión o poco realista' }]
        }
      ]
    },
    C: {
      titulo: 'Sección C. Preguntas para guías locales, vaquianos y sabedores',
      intro: 'Evalúa pertinencia comunitaria, factibilidad operativa en territorio y viabilidad económica.',
      preguntas: [
        {
          n: 8,
          dimension: 'Pertinencia y viabilidad (asignación de turnos y certificación)',
          texto: '¿Considera justo y útil el sistema de rotación de turnos y certificación de saberes locales para que los ingresos lleguen de forma directa y equitativa a los guías del territorio?',
          campos: [
            { id: 'c8', tipo: 'radio', columna: 'C8 Rotación de turnos y certificación', opciones: [
              '1 – Totalmente en desacuerdo (no se adapta a cómo trabajamos aquí)',
              '2 – En desacuerdo',
              '3 – Neutral / Tengo dudas sobre cómo se administraría',
              '4 – De acuerdo, con algunos ajustes en las reglas de turnos',
              '5 – Totalmente de acuerdo (mejora nuestras condiciones actuales)'
            ] }
          ]
        },
        {
          n: 9,
          dimension: 'Factibilidad operativa (conectividad y registro de datos en ruta)',
          texto: 'En las condiciones reales de campo en Chingaza (señal móvil intermitente, clima, tiempos de recorrido), ¿qué tan viable es usar el celular para confirmar reservas y registrar huellas o rastros del oso?',
          campos: [
            { id: 'c9', tipo: 'radio', columna: 'C9 Viabilidad del celular en campo', opciones: [
              'Muy difícil: casi no hay señal o no todos manejan aplicaciones móviles',
              'Posible solo si la aplicación funciona sin internet (modo offline) y es muy sencilla',
              'Totalmente viable tal como está planteado en el prototipo'
            ] }
          ]
        },
        {
          n: 10,
          dimension: 'Hallazgos críticos / riesgos desde el territorio',
          texto: '¿Qué condición o regla considera indispensable ajustar para que este modelo funcione en la práctica y no genere conflictos entre guías, comunidad o Parques Nacionales?',
          campos: [{ id: 'c10', tipo: 'texto', columna: 'C10 Regla indispensable a ajustar' }]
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
