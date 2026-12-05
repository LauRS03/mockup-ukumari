(async function () {
  const raiz = document.getElementById('app');
  const fmt = Calc.formatoPesos;

  let CFG;
  try {
    const r = await fetch('/api/config');
    if (!r.ok) throw new Error(r.status);
    CFG = await r.json();
  } catch {
    raiz.innerHTML = '<div class="cargando">No pudimos cargar la información. Recarga la página en unos segundos.</div>';
    return;
  }

  const T = CFG.tarifas;
  const LOGO = '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#E8A33D"/><path d="M4 28 L13 13 L19 22 L24 16 L32 28 Z" fill="#16423A"/></svg>';
  const CHECK = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 L6.5 12 L13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Estado ----------
  const GUARDADO = 'goa-estado-v1';
  const hoyLocal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const encVacia = (extra = {}) => ({ rol: '', nombre: '', fecha: hoyLocal(), reserva: null, autoriza: false, resp: {}, ...extra });
  const inicial = {
    step: 'home',
    d: CFG.fechaPorDefecto,
    a: [0, 1, 0, 0],
    veh: 0,
    sel: CFG.guias[0] && CFG.guias[0].id,
    ruta: CFG.rutas[0] && CFG.rutas[0].id,
    filtro: 'Todas',
    tipo: 'privada',
    foto: null,
    idioma: 'Español',
    desp: {},
    resp: { nombre: '', documento: '', correo: '', telefono: '' },
    acepta: false,
    autoriza: false,
    enviando: false,
    errores: [],
    conf: null,
    enc: encVacia(),
    encOk: null,
    encErrores: [],
    encEnviando: false
  };
  let state = { ...inicial };
  try {
    const prev = JSON.parse(sessionStorage.getItem(GUARDADO) || 'null');
    if (prev) state = { ...state, ...prev, enviando: false, errores: [], encEnviando: false, encErrores: [] };
  } catch { /* sin almacenamiento */ }
  if (!state.enc || typeof state.enc !== 'object' || !state.enc.resp) state.enc = encVacia();
  if (!state.desp || typeof state.desp !== 'object') state.desp = {};
  if (!CFG.guias.some((g) => g.idiomas.includes(state.idioma))) state.idioma = inicial.idioma;
  state.foto = null;
  if (!CFG.fechas[state.d]) state.d = CFG.fechaPorDefecto;
  if (!CFG.guias.some((g) => g.id === state.sel)) state.sel = inicial.sel;
  if (!CFG.rutas.some((r) => r.id === state.ruta)) state.ruta = inicial.ruta;
  if (!Array.isArray(state.a) || state.a.length !== T.categorias.length) state.a = inicial.a;

  function setState(cambios, { render: rerender = true } = {}) {
    state = { ...state, ...cambios };
    try {
      const { enviando, errores, encEnviando, encErrores, ...persistir } = state;
      sessionStorage.setItem(GUARDADO, JSON.stringify(persistir));
    } catch { /* sin almacenamiento */ }
    if (rerender) render();
  }

  // ---------- Navegación por hash ----------
  function leerHash() {
    const partes = location.hash.replace(/^#\/?/, '').split('/');
    if (partes[0] === 'ruta' && CFG.rutas.some((r) => r.id === partes[1])) return { step: 'ruta', ruta: partes[1] };
    if (partes[0] === 'reserva') return { step: 'reserva' };
    if (partes[0] === 'confirmacion' && state.conf) return { step: 'conf' };
    if (partes[0] === 'encuesta') return { step: 'encuesta' };
    if (partes[0] === 'experiencia' && CFG.experiencias.some((x) => x.id === partes[1])) return { step: 'experiencia', exp: partes[1] };
    return { step: 'home' };
  }
  function ir(step, extra = {}) {
    const hashes = { reserva: '#/reserva', conf: '#/confirmacion', encuesta: '#/encuesta' };
    const hash = step === 'ruta' ? '#/ruta/' + (extra.ruta || state.ruta)
      : step === 'experiencia' ? '#/experiencia/' + (extra.exp || state.exp)
      : hashes[step] || '#/';
    const cambios = { ...extra, step };
    if (step === 'ruta') cambios.sel = guiaParaRuta(extra.ruta || state.ruta, state.sel);
    setState(cambios, { render: false });
    if (location.hash !== hash) location.hash = hash;
    else render();
  }
  window.addEventListener('hashchange', () => {
    const h = leerHash();
    if (h.step === 'reserva' && !rutaReservable(rutaActual())) return ir('home');
    if (h.step === 'encuesta' && state.step !== 'encuesta') h.encOk = null;
    if (h.step === 'ruta') h.sel = guiaParaRuta(h.ruta, state.sel);
    setState(h);
  });

  // ---------- Derivados ----------
  const pax = () => state.a.reduce((s, n) => s + n, 0);
  const fecha = () => CFG.fechas[state.d];
  const rutaActual = () => CFG.rutas.find((r) => r.id === state.ruta);
  const guiaActual = () => CFG.guias.find((g) => g.id === state.sel);
  // Guías que trabajan una ruta, en orden de rotación (locales por servicios, luego externos).
  const guiasDeRuta = (rutaId) => CFG.guias.filter((g) => !g.rutas || g.rutas.includes(rutaId));
  function guiaParaRuta(rutaId, sel) {
    const lista = guiasDeRuta(rutaId);
    return lista.some((g) => g.id === sel) ? sel : (lista[0] && lista[0].id) || sel;
  }
  // El turno se numera dentro de cada ruta, para que no salte números.
  function turnosDeRuta(rutaId) {
    let n = 0;
    return Object.fromEntries(guiasDeRuta(rutaId).map((g) => [g.id, g.externo ? g.turno : `Turno ${++n}`]));
  }
  function textoGuiasRuta(r) {
    const lista = guiasDeRuta(r.id);
    const ext = lista.filter((g) => g.externo).length;
    return `${lista.length} guías: ${lista.length - ext} locales y ${ext} ${ext === 1 ? 'externo' : 'externos'}`;
  }
  const rutaReservable = (r) => !!r && r.estado === 'abierta' && r.cupos > 0;
  const calculo = () => Calc.calcular(T, state.a, state.veh, guiaActual().externo, state.tipo);
  const C = T.compartida;

  // ---------- Expectativas y políticas ----------
  const TEXTO_OSO = 'Probablemente no, y es mejor saberlo antes de ir. El oso andino es tímido, recorre grandes distancias y evita a las personas, así que verlo es poco frecuente, incluso para quienes viven en el páramo. Lo que sí es muy probable es encontrar sus rastros: huellas, rascaderos en los troncos y restos de las plantas que come. Tu guía te enseña a leerlos. Si tienes la suerte de verlo, mantén 20 metros, no corras y no tomes selfies.';

  const expActual = () => CFG.experiencias.find((x) => x.id === state.exp);

  function galeriaRuta(r) {
    const fotos = r.galeria || [];
    if (!fotos.length) return '';
    return `<div class="galeria" aria-label="Fotos de ${esc(r.nombre)}">
      ${fotos.map((f, i) => `<button class="galeria-item" data-action="foto" data-i="${i}" data-k="foto-${i}" aria-label="Ver foto: ${esc(f.texto)}">
        <img src="${esc(f.img)}" alt="" loading="lazy"><span>${esc(f.texto)}</span>
      </button>`).join('')}
      ${CFG.mostrarAvisoEjemplo ? '<p class="small muted galeria-nota">Algunas son fotos de referencia del páramo de Chingaza.</p>' : ''}
    </div>`;
  }
  function visorFoto(r) {
    const fotos = r.galeria || [];
    const i = state.foto;
    if (i === null || i === undefined || !fotos[i]) return '';
    const f = fotos[i];
    return `<div class="visor" role="dialog" aria-modal="true" aria-label="Foto ${i + 1} de ${fotos.length}: ${esc(f.texto)}">
      <button class="visor-fondo" data-action="cerrar-foto" tabindex="-1" aria-hidden="true"></button>
      <figure>
        <img src="${esc(f.img)}" alt="${esc(f.texto)}">
        <figcaption>${esc(f.texto)} · ${i + 1} de ${fotos.length}</figcaption>
      </figure>
      <div class="visor-botones">
        ${fotos.length > 1 ? `<button class="btn btn-borde" data-action="foto" data-i="${(i - 1 + fotos.length) % fotos.length}" data-k="foto-ant">← Anterior</button>` : ''}
        <button class="btn btn-primario" data-action="cerrar-foto" data-k="cerrar-foto">Cerrar</button>
        ${fotos.length > 1 ? `<button class="btn btn-borde" data-action="foto" data-i="${(i + 1) % fotos.length}" data-k="foto-sig">Siguiente →</button>` : ''}
      </div>
    </div>`;
  }

  // Esquema ilustrativo para rutas sin mapa oficial: punto de control, sendero y paradas numeradas.
  function esquemaRecorrido(paradas) {
    const n = paradas.length;
    const ys = [100, 62, 84, 46, 70, 38];
    const pts = [{ x: 70, y: 112 }, ...paradas.map((_, i) => ({ x: Math.round(150 + (i * 400) / Math.max(1, n - 1)), y: ys[i % ys.length] }))];
    const d = pts.map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `L${p.x} ${p.y}`)).join(' ');
    return `<svg class="esquema" viewBox="0 0 600 150" role="img" aria-label="Esquema del recorrido: punto de control y ${n} paradas">
      <rect x="1" y="1" width="598" height="148" rx="14" fill="#E3EDDF" stroke="#C9D8C3"/>
      <path d="M0 128 C 30 124, 50 118, ${pts[0].x} ${pts[0].y}" fill="none" stroke="#C8352E" stroke-width="4" stroke-dasharray="10 7"/>
      <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#2F6B57" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>
      <g transform="translate(${pts[0].x - 13} ${pts[0].y - 34})"><path d="M13 0 C 5 0 0 6 0 13 C 0 22 13 32 13 32 C 13 32 26 22 26 13 C 26 6 21 0 13 0 Z" fill="#E8A33D"/><path d="M7 15 L13 9 L19 15 L19 21 L7 21 Z" fill="#FFFFFF"/></g>
      ${pts.slice(1).map((p, i) => `<g><circle cx="${p.x}" cy="${p.y - 18}" r="13" fill="#E8C23D" stroke="#FFFFFF" stroke-width="2"/><text x="${p.x}" y="${p.y - 13}" text-anchor="middle" font-family="Space Grotesk, Inter, sans-serif" font-weight="700" font-size="14" fill="#1C2421">${i + 1}</text><circle cx="${p.x}" cy="${p.y}" r="4" fill="#16423A"/></g>`).join('')}
    </svg>`;
  }

  function seccionRecorrido(r) {
    const rc = r.recorrido;
    if (!rc) return '<p class="muted" style="margin:0">La información de este sendero está por confirmar con Parques.</p>';
    const galeria = r.galeria || [];
    const iMapa = galeria.findIndex((g) => g.tipo === 'mapa');
    const iFicha = galeria.findIndex((g) => g.tipo === 'ficha');
    const oficial = rc.fuente === 'oficial';
    const pc = r.puntoControl;
    const dato = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
    return `<div class="recorrido">
      ${rc.mapa && iMapa >= 0
        ? `<button class="mapa-btn" data-action="foto" data-i="${iMapa}" data-k="mapa" aria-label="Ampliar el mapa del sendero"><img src="${esc(rc.mapa)}" alt="Mapa 3D del sendero con el punto de control y las paradas numeradas"></button>
           <p class="small muted" style="margin:6px 0 0">Línea blanca: sendero · línea roja: vía vehicular · casa: puesto de control. Toca el mapa para ampliarlo.</p>`
        : `${esquemaRecorrido(rc.paradas)}<p class="small muted" style="margin:6px 0 0">Esquema ilustrativo: no está a escala. La casa es el punto de control y los números, las paradas.</p>`}
      <ol class="paradas">
        ${rc.paradas.map((p, i) => `<li>
          <span class="parada-num" aria-hidden="true">${i + 1}</span>
          ${p.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy">` : ''}
          <div><b>${esc(p.titulo)}</b><p>${esc(p.texto)}</p></div>
        </li>`).join('')}
      </ol>
      <dl class="ficha-ruta">
        ${dato('Ubicación', esc(rc.ubicacion))}
        ${dato('Dificultad', esc(r.dificultad))}
        ${dato('Distancia', esc(r.distancia))}
        ${dato('Duración', esc(r.tiempo))}
        ${dato('Capacidad', r.capacidad ? `${r.capacidad} personas por día` : 'Por confirmar')}
        ${dato('Horario del sendero', rc.horario ? esc(rc.horario) : `Ingreso ${esc(CFG.horarios.pasadia)}`)}
        ${dato('Punto de control', pc ? esc(pc.nombre) + (pc.altura ? ` · ${esc(pc.altura)}` : '') : 'Por confirmar')}
      </dl>
      <p class="recorrido-texto"><b>Lo que lo hace especial:</b> ${esc(rc.destacado)}</p>
      <div class="recorrido-texto"><b>Actividades permitidas:</b> <span class="chips" style="display:inline-flex;margin-left:4px">${rc.permitidas.map((a) => `<span class="chip-estatico">${esc(a)}</span>`).join('')}</span></div>
      <p class="small muted" style="margin:14px 0 0">${oficial
        ? `Fuente: ficha oficial del sendero, Parques Nacionales Naturales.${iFicha >= 0 ? ` <button class="btn-texto" data-action="foto" data-i="${iFicha}" data-k="ver-ficha">Ver la ficha completa</button>` : ''}`
        : 'Paradas y datos de ejemplo, por confirmar con la ficha oficial de Parques.'}</p>
    </div>`;
  }

  function detallePoliza(ctx) {
    const p = CFG.poliza;
    if (!p) return '';
    return desplegable(`poliza-${ctx}`, '¿Qué cubre la póliza?', 'Vigencia, coberturas y qué hacer si hay un accidente', `<div class="poliza-detalle">
      <p><b>Vigencia:</b> ${esc(p.vigencia)}</p>
      <div class="poliza-cols">
        <div><b>Cubre</b><ul>${p.cubre.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><b>No cubre</b><ul>${p.noCubre.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
      <p><b>Si tienes un accidente:</b> ${esc(p.enAccidente)}</p>
      ${CFG.mostrarAvisoEjemplo && p.aviso ? `<p class="small muted">${esc(p.aviso)}</p>` : ''}
    </div>`);
  }

  // Personas ya inscritas en la salida compartida: valor de ejemplo estable por ruta y fecha.
  const inscritosEjemplo = (rutaId, dIdx) => ((dIdx * 3 + rutaId.length) % Math.max(1, C.minPersonas - 2)) + 1;
  function bloqueCompartida(rutaId, dIdx, personas, privada) {
    const ya = inscritosEjemplo(rutaId, dIdx);
    const con = ya + personas;
    const faltan = Math.max(0, C.minPersonas - con);
    const dif = Math.max(0, privada - personas * C.tarifaPersona);
    return `<div class="compartida">
      <div><b>Grupo en formación${CFG.mostrarAvisoEjemplo ? ' (ejemplo)' : ''}:</b> ${ya} ${ya === 1 ? 'persona confirmada' : 'personas confirmadas'} + tu grupo (${personas}) = <b>${con} de ${C.minPersonas}</b> para salir.</div>
      <div class="barra-cupo" aria-hidden="true"><i style="width:${Math.min(100, Math.round((con / C.minPersonas) * 100))}%"></i></div>
      ${faltan === 0
        ? '<p><b>Con tu grupo se completa el mínimo:</b> la salida queda confirmada.</p>'
        : `<p>Faltan <b>${faltan} ${faltan === 1 ? 'persona' : 'personas'}</b> para completar el mínimo.</p>
           <p class="small">Si ${C.plazoHoras} horas antes de la salida no se completa el mínimo, te avisamos y eliges: <b>pasar a salida privada</b> pagando la diferencia de la guianza (${fmt(dif)}), <b>cambiar de fecha</b> sin costo o pedir el <b>reembolso completo</b> de tu reserva.</p>`}
    </div>`;
  }

  function seccionSalida(r, c) {
    const n = c.totalPersonas;
    const privada = Calc.calcular(T, state.a, state.veh, guiaActual().externo, 'privada').guianza;
    const puede = n <= C.maxGrupo;
    const opcion = (valor, titulo, detalle, deshabilitada) => `<label class="opcion-enc opcion-salida${deshabilitada ? ' deshabilitada' : ''}">
      <input type="radio" name="tipo-salida" value="${valor}" data-tipo data-k="tipo-${valor}"${c.salida === valor ? ' checked' : ''}${deshabilitada ? ' disabled' : ''}>
      <span><b>${titulo}</b><br><span class="small">${detalle}</span></span>
    </label>`;
    return `<section class="tarjeta form-seccion">
      <h2>¿Cómo quieren ir?</h2>
      <p class="muted" style="font-size:14px;margin:6px 0 0;line-height:1.5">Si son pocos, pueden compartir la salida con otros visitantes y pagar menos guianza. Siempre hay máximo ${T.maxPorGuia} personas por guía.</p>
      <fieldset class="grupo"><legend class="sr-only">Tipo de salida</legend>
        ${opcion('privada', 'Salida privada · solo tu grupo', `Guianza: ${fmt(T.guianza)} por guía; cada guía acompaña hasta ${T.maxPorGuia} personas.${c.guias > 1 ? ` Tu grupo necesita ${c.guias} guías: ${fmt(privada)}.` : ''}${n > 1 ? ` Sale a ${fmt(Math.round(privada / n))} por persona.` : ''}`, false)}
        ${opcion('compartida', 'Salida compartida · con otros visitantes', `${fmt(C.tarifaPersona)} de guianza por persona. Para grupos de hasta ${C.maxGrupo} personas; sale cuando el grupo reúne mínimo ${C.minPersonas}.`, !puede)}
      </fieldset>
      ${!puede ? `<p class="small muted" style="margin:8px 0 0">Con ${n} personas la salida es privada: la compartida es para grupos de hasta ${C.maxGrupo}.</p>` : ''}
      ${c.salida === 'compartida' ? bloqueCompartida(r.id, state.d, n, privada) : ''}
    </section>`;
  }

  const politicaGuia = (titulo = '¿Y si tu guía no puede ir?') => `<div class="politica">
    ${titulo ? `<b>${titulo}</b>` : ''}
    <p>Si por fuerza mayor (enfermedad, emergencia familiar o clima) tu guía no puede asistir, la organización asigna al <b>siguiente guía en turno</b> disponible para tu ruta, fecha e idioma y te avisamos con su perfil, cuando sea posible con al menos ${CFG.guiaAvisoHoras} horas de anticipación. Tú decides:</p>
    <ul>
      <li>Aceptar al guía suplente, sin costo adicional.</li>
      <li>Elegir otro guía disponible.</li>
      <li>Cambiar la fecha sin costo.</li>
      <li>Pedir el reembolso completo de la guianza.</li>
    </ul>
    <p class="small">El guía que canceló por fuerza mayor conserva su lugar en la rotación de turnos.</p>
  </div>`;
  const punto = (r) => (r.puntoControl ? r.puntoControl.nombre : 'punto de inducción por confirmar con Parques');

  function insigniaRuta(r) {
    if (r.estado === 'suspendida') return { txt: 'Suspendida', cls: 'apagado' };
    if (r.estado === 'llena' || r.cupos <= 0) return { txt: 'Cupo lleno', cls: 'apagado' };
    return { txt: `${r.cupos} cupos`, cls: r.cupos < 10 ? 'aviso' : 'ok' };
  }
  const GUIAS_VISIBLES = 6;

  // Desplegable nativo (<details>) que recuerda si está abierto aunque la página se vuelva a pintar.
  function desplegable(id, titulo, resumen, contenido, { abierto = false, clase = '' } = {}) {
    const open = id in state.desp ? state.desp[id] : abierto;
    return `<details class="desplegable ${clase}" data-desp="${esc(id)}"${open ? ' open' : ''}>
      <summary data-k="desp-${esc(id)}"><span class="desp-titulo">${titulo}</span>${resumen ? `<span class="desp-resumen">${resumen}</span>` : ''}</summary>
      <div class="desp-cuerpo">${contenido}</div>
    </details>`;
  }
  const etiquetaGuia = (g) => `<span class="etiqueta ${g.externo ? 'aviso' : 'ok'}">${g.externo ? 'GUÍA EXTERNO' : 'GUÍA LOCAL'}</span>`;
  const avatarGuia = (g, cls = 'avatar') => (g.foto
    ? `<img class="${cls}${g.externo ? ' externo' : ''}" src="${esc(g.foto)}" alt="${cls === 'avatar' ? 'Foto de ' + esc(g.nombre) : ''}" loading="lazy">`
    : `<div class="${cls} avatar-iniciales${g.externo ? ' externo' : ''}" aria-hidden="true">${esc(g.iniciales || g.nombre.slice(0, 2))}</div>`);
  const fem = (g, o, a) => (g.genero === 'mujer' ? a : o);

  const contenidoSobreMi = (g) => `<div class="info-guia ${g.externo ? 'externo' : 'local'}">
      ${g.sobreMi ? `<p class="sobre-mi">“${esc(g.sobreMi)}”</p>` : ''}
      ${g.procedencia ? `<p><b>Dónde vivo:</b> ${esc(g.procedencia)}</p>` : ''}
      <p class="small">${g.externo
        ? `<b>${fem(g, 'Guía externo', 'Guía externa')}:</b> viene de fuera del territorio. Está ${fem(g, 'autorizado', 'autorizada')} por Parques dentro del 20 % de cupo para guías externos.${T.recargoPct > 0 ? ` Si ${fem(g, 'lo', 'la')} eliges, se suma un ${T.recargoPct} % sobre la guianza que va al fondo de conservación del oso andino.` : ''}`
        : `<b>Guía local:</b> vive en el parque o en un sector cercano, es parte de la comunidad y tiene certificación de ecoturismo comunitario. Lo que pagas por la guianza llega directo a su organización.`}</p>
    </div>`;
  // Línea corta de confianza: número de reseñas y los dos temas mejor calificados.
  function resumenGuia(g) {
    if (!g.calificaciones) return '';
    const top = CFG.criterios.filter((c) => g.calificaciones[c.id] != null)
      .sort((a, b) => g.calificaciones[b.id] - g.calificaciones[a.id]).slice(0, 2)
      .map((c) => `${esc(c.label.toLowerCase())} ${decimal(g.calificaciones[c.id])}`);
    return `<div class="guia-resumen">Según ${g.resenas} reseñas · destaca en ${top.join(' y ')}</div>`;
  }
  function perfilGuia(g) {
    const coms = g.comentarios || [];
    return `${contenidoSobreMi(g)}
      <div class="perfil-bloque"><div class="comentarios-titulo">Calificaciones por tema</div>${calificaciones(g)}</div>
      ${coms.length ? `<div class="perfil-bloque"><div class="comentarios-titulo">Lo que dicen los visitantes</div>
        <ul class="comentarios">${coms.map((c) => `<li>
          <p>“${esc(c.texto)}”</p>
          <div class="comentario-cab"><b>${esc(c.autor)}</b><span class="muted">· ${esc(c.ciudad)} · ${esc(c.fecha)}</span></div>
        </li>`).join('')}</ul></div>` : ''}
      <div class="guia-servicios">${g.servicios} ${g.servicios === 1 ? 'servicio' : 'servicios'} este mes</div>`;
  }
  const metaGuia = (g) => [g.organizacion, g.certificacion, g.idiomas.join(' / ')].join(' · ');
  const decimal = (n) => n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const calificaciones = (g) => {
    if (!g.calificaciones || !CFG.criterios.length) return '';
    return `<div class="criterios" role="list" aria-label="Calificaciones por tema">
      ${CFG.criterios.filter((c) => g.calificaciones[c.id] != null).map((c) => {
        const v = g.calificaciones[c.id];
        return `<div class="criterio" role="listitem">
          <span class="criterio-nombre">${esc(c.label)}</span>
          <span class="barra" aria-hidden="true"><i style="width:${Math.round((v / 5) * 100)}%"></i></span>
          <b>${decimal(v)}</b><span class="sr-only"> de 5</span>
        </div>`;
      }).join('')}
    </div>
    ${g.resenas ? `<div class="criterios-nota">Según ${g.resenas} reseñas de visitantes</div>` : ''}`;
  };

  function setAge(i, delta) {
    const m = state.a.slice();
    m[i] = Math.max(0, Math.min(CFG.maxPorCategoria, m[i] + delta));
    const total = m.reduce((s, n) => s + n, 0);
    if (total < 1) return;
    setState({ a: m, tipo: state.tipo === 'compartida' && total > C.maxGrupo ? 'privada' : state.tipo });
  }

  // ---------- Piezas comunes ----------
  const opcionesFecha = () => CFG.fechas.map((f, i) => `<option value="${i}"${i === state.d ? ' selected' : ''}>${esc(f.corta)}</option>`).join('');
  const fila = (k, v, cls = '') => `<div class="fila ${cls}"><span>${k}</span><span>${v}</span></div>`;

  function encabezado(tipo) {
    const marca = `<button class="marca" data-action="inicio" data-k="marca">${LOGO}<span><span class="h marca-nombre">Guías del Oso Andino</span>${tipo === 'home' ? '<br><span class="marca-sub">Con el apoyo de Parques Nacionales Naturales</span>' : ''}</span></button>`;
    let der = '';
    if (tipo === 'home') {
      der = `<nav class="nav" aria-label="Principal">
        <button class="btn-texto-claro" data-action="scroll" data-target="rutas">Rutas</button>
        <button class="btn-texto-claro" data-action="scroll" data-target="experiencias">Experiencias</button>
        <button class="btn-texto-claro" data-action="scroll" data-target="como-funciona">Cómo reservar</button>
        <button class="btn btn-ocre" data-action="scroll" data-target="buscador">Reservar</button>
      </nav>`;
    } else if (tipo === 'ruta') {
      der = `<div class="small" style="color:var(--claro2)">${esc(CFG.areaProtegida)} · Reserva en curso</div>`;
    } else if (tipo === 'reserva') {
      der = `<ol class="pasos" aria-label="Pasos de la reserva"><li>1 Ruta y fecha</li><li>2 Guía</li><li aria-current="step">3 Datos y ${CFG.modoReserva === 'solicitud' ? 'envío' : 'pago'}</li></ol>`;
    } else {
      der = `<div class="small" style="color:var(--claro2)">${esc(CFG.areaProtegida)}</div>`;
    }
    return `<header class="encabezado"><div class="wrap">${marca}${der}</div></header>`;
  }

  function pie() {
    return `<footer class="pie"><div class="wrap">
      <div><div class="h">Atención ${esc(CFG.areaProtegida)}</div>Celular <a href="tel:+57${esc(CFG.contacto.celular.replace(/\D/g, ''))}">${esc(CFG.contacto.celular)}</a><br><a href="mailto:${esc(CFG.contacto.correo)}">${esc(CFG.contacto.correo)}</a></div>
      <div><div class="h">Encuesta del piloto</div>Para visitantes, guías, sabedores y aliados.<br><a href="#/encuesta" data-action="encuesta">Llenar la encuesta</a></div>
      ${CFG.mostrarAvisoEjemplo ? '<div style="max-width:420px">Versión con datos de ejemplo. Rutas, tarifas de ingreso y horarios tomados de los documentos de reserva del PNN Chingaza. Cupos, guías y tarifa de guianza son ilustrativos.</div>' : ''}
    </div></footer>`;
  }

  // Cada concepto dice quién lo recibe y, con detalle, para qué es.
  function filasCosto(c, g, { detalle = false } = {}) {
    const n = c.totalPersonas;
    const veh = T.vehiculos[state.veh];
    const ej = CFG.mostrarAvisoEjemplo ? ' (ejemplo)' : '';
    const paraQue = [];
    const pago = (titulo, quien, monto, para, extra = '') => {
      if (detalle && para) paraQue.push(`<li><b>${titulo.split(' · ')[0]}:</b> ${para}${extra}</li>`);
      return `<div class="pago">
      <div class="fila"><span><b>${titulo}</b></span><span>${fmt(monto)}</span></div>
      <div class="pago-quien">Recibe: ${quien}</div>
    </div>`;
    };
    let h = '';
    h += pago(`Ingreso al parque · ${n} ${n === 1 ? 'persona' : 'personas'}`, 'Parques Nacionales Naturales', c.ingreso,
      'Derecho de entrada al área protegida. Sostiene a los guardaparques, el mantenimiento de los senderos y el control de cupos que protege el hábitat del oso.');
    if (c.vehiculo > 0) h += pago(`Vehículo · ${esc(veh.label.toLowerCase())}`, 'Parques Nacionales Naturales', c.vehiculo,
      'Derecho de ingreso del vehículo al área protegida y uso del parqueadero autorizado.');
    h += pago(`Póliza de accidentes y rescate · ${n} × ${fmt(T.polizaPorPersona)}${ej}`, 'aseguradora aliada', c.poliza,
      'Cubre a cada persona por accidentes y rescate en montaña durante la visita. Se emite sola con tu pago y llega a tu correo.');
    const guiasTxt = T.guianzaPorGuia && c.guias > 1 ? ` · ${c.guias} guías` : '';
    const reparto = !g.externo && CFG.repartoGuianza.length
      ? `<ul class="pago-reparto" aria-label="Cómo se reparte la guianza">${CFG.repartoGuianza.map((r) => `<li><span>${esc(r.concepto)} · ${r.pct} %</span><span>${fmt(Math.round((c.guianza * r.pct) / 100))}</span></li>`).join('')}</ul>
        <div class="pago-para">Reparto interno de la organización${ej}.</div>`
      : '';
    const tituloGuianza = c.salida === 'compartida' ? `Guianza · salida compartida · ${n} × ${fmt(C.tarifaPersona)}${ej}` : `Guianza · salida privada${guiasTxt}${ej}`;
    const compartidaTxt = c.salida === 'compartida'
      ? 'Es tu parte de la guianza de una salida con otros visitantes. '
      : `Tarifa de ${fmt(T.guianza)} por guía${c.guias > 1 ? ` × ${c.guias} guías` : ''}: cada guía acompaña hasta ${T.maxPorGuia} personas y, desde la persona ${T.maxPorGuia + 1}, el parque exige un guía adicional. `;
    h += pago(tituloGuianza, g.externo ? 'agencia aliada' : `${esc(g.organizacion)}, sin intermediarios`, c.guianza,
      compartidaTxt + (g.externo
        ? `Paga el acompañamiento de ${esc(g.nombre)}, ${fem(g, 'guía externo autorizado', 'guía externa autorizada')} por Parques, durante todo el recorrido.`
        : `Paga el acompañamiento de ${esc(g.nombre)} durante todo el recorrido. La organización comunitaria lo reparte así:`),
      reparto);
    if (c.recargo > 0) h += `<div class="fila fila-recargo"><span>Fondo de conservación del oso · ${T.recargoPct} %</span><span>${fmt(c.recargo)}</span></div>`;
    if (paraQue.length) h += desplegable('para-que', '¿Para qué es cada pago?', 'Qué paga cada concepto y cómo se reparte la guianza', `<ul class="para-que">${paraQue.join('')}</ul>`, { clase: 'desp-compacto' });
    h += fila('Total', fmt(c.total), 'fila-total');
    return h;
  }

  // ---------- Pantalla: inicio ----------
  function vistaInicio() {
    const f = fecha();
    const rutas = CFG.rutas.filter((r) => state.filtro === 'Todas' || r.dificultad === state.filtro);
    const orden = ['Baja', 'Media', 'Medio–alta', 'Alta'];
    const rango = (d) => (orden.includes(d) ? orden.indexOf(d) : orden.length);
    const niveles = ['Todas', ...[...new Set(CFG.rutas.map((r) => r.dificultad).filter((d) => d !== 'Por definir'))].sort((a, b) => rango(a) - rango(b))];
    return `${encabezado('home')}
    <main>
      <section class="hero">
        <img src="/img/laguna.jpg" alt="" fetchpriority="high">
        <div class="wrap">
          <div class="hero-texto">
            <div class="pildora">${esc(CFG.areaProtegida)} · hábitat del oso andino</div>
            <h1>Recorre el páramo con quienes lo habitan</h1>
            <p>Reserva tu ruta, elige a tu guía y ${CFG.modoReserva === 'solicitud' ? 'solicita tu cupo' : 'paga'} en un solo lugar. Lo que pagas por la guianza llega directo a las comunidades del parque${T.recargoPct > 0 ? ', y parte de cada reserva con guía externo protege al oso andino' : ''}.</p>
          </div>
          <div class="buscador" id="buscador">
            <h2 class="h" style="font-size:20px">Consulta disponibilidad</h2>
            <div class="campo"><span>Área protegida</span><div class="valor-fijo">${esc(CFG.areaProtegida)}</div></div>
            <div class="buscador-fila">
              <label class="campo" style="flex:1 1 170px">Fecha de visita<select data-action="fecha" data-k="fecha-home">${opcionesFecha()}</select></label>
              <div class="campo" style="flex:1 1 150px"><span id="lbl-personas">Personas</span>
                <div class="contador-caja" role="group" aria-labelledby="lbl-personas">
                  <button data-action="menos-uno" data-k="menos-home" aria-label="Quitar una persona"${pax() <= 1 ? ' disabled' : ''}>−</button>
                  <span aria-live="polite">${pax()}</span>
                  <button data-action="mas-adulto" data-k="mas-home" aria-label="Añadir una persona">+</button>
                </div>
              </div>
            </div>
            <button class="btn btn-primario" data-action="scroll" data-target="rutas">Ver rutas disponibles</button>
            <div class="small muted">En el siguiente paso te preguntamos la edad de cada persona y si entran con vehículo. Ingreso en puntos de inducción de ${esc(CFG.horarios.pasadia)} (pasadía). Salida del área protegida a las ${esc(CFG.horarios.salida)}.</div>
          </div>
        </div>
      </section>

      <section class="wrap principios" aria-label="Principios">
        <div class="rejilla-3">
          <div class="tarjeta principio"><div class="h">80 %</div><p>de los guías autorizados en cada área son comunitarios certificados.</p></div>
          <div class="tarjeta principio"><div class="h">Pago directo</div><p>Las actividades comunitarias se pagan a la organización, sin intermediarios.</p></div>
          ${T.recargoPct > 0
            ? `<div class="tarjeta principio"><div class="h">${T.recargoPct} % al oso</div><p>El recargo por guía externo va completo al fondo de conservación.</p></div>`
            : '<div class="tarjeta principio"><div class="h">Turnos justos</div><p>La rotación reparte las reservas entre los guías de la comunidad.</p></div>'}
        </div>
      </section>

      <section class="wrap seccion" id="rutas">
        <div class="seccion-cab">
          <div><h2>Rutas del inventario oficial</h2><div class="muted" style="margin-top:6px">Disponibilidad para ${esc(f.larga)} · ${pax()} ${pax() === 1 ? 'persona' : 'personas'}${CFG.mostrarAvisoEjemplo ? ' (valores de ejemplo)' : ''}</div></div>
          <div class="chips" role="group" aria-label="Filtrar por dificultad">
            ${niveles.map((n) => `<button class="chip" data-action="filtro" data-valor="${esc(n)}" data-k="filtro-${esc(n)}" aria-pressed="${state.filtro === n}">${esc(n)}</button>`).join('')}
          </div>
        </div>
        <div class="rejilla-3">
          ${rutas.map((r) => {
            const b = insigniaRuta(r);
            return `<button class="tarjeta tarjeta-ruta" data-action="ruta" data-id="${esc(r.id)}" data-k="ruta-${esc(r.id)}">
              <div class="foto"><img src="${esc(r.img)}" alt="" loading="lazy" style="object-position:${esc(r.imgPos || 'center')}"><span class="insignia ${b.cls}">${b.txt}</span></div>
              <div class="cuerpo">
                <h3>${esc(r.nombre)}</h3>
                <div class="muted" style="font-size:14px">${esc(r.sector)} · ${esc(r.municipio)}${r.puntoControl ? ' · ' + esc(r.puntoControl.nombre) : ''}</div>
                <div class="datos"><span>${esc(r.dificultad)}</span><span>${esc(r.tiempo)}</span><span>${esc(r.distancia)}</span></div>
                <div class="pie-tarjeta pie-con-enlace"><span>${rutaReservable(r) ? textoGuiasRuta(r) : esc(r.guiasTexto || (r.estado === 'suspendida' ? 'Cerrada por Parques' : 'Sin cupos para esta fecha'))}</span><span class="enlace-flecha" aria-hidden="true">Ver ruta →</span></div>
              </div>
            </button>`;
          }).join('') || '<p class="muted">No hay rutas con esa dificultad.</p>'}
        </div>
      </section>

      <section class="wrap seccion" id="experiencias">
        <h2>Experiencias con sabedores y baquianos</h2>
        <p class="muted" style="margin:6px 0 24px;max-width:680px;line-height:1.5">Actividades más allá del sendero, guiadas por quienes han vivido el páramo toda la vida. Cada comunidad decide qué saberes comparte, y Parques valida que sean compatibles con el hábitat del oso.</p>
        <div class="rejilla-4">
          ${CFG.experiencias.map((x, i) => {
            return `<button class="tarjeta tarjeta-exp" data-action="experiencia" data-id="${esc(x.id)}" data-k="exp-${i}">
              <div class="foto">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ''}<span class="insignia ${x.nueva ? 'aviso' : 'ok'}">${x.nueva ? 'Nueva · en evaluación' : 'En inventario'}</span></div>
              <div class="cuerpo">
                <h3>${esc(x.titulo)}</h3>
                <div class="small" style="color:var(--texto3)">${esc(x.quien)}</div>
                <div class="pie-tarjeta pie-con-enlace"><span>${esc(x.lugar)} · ${esc(x.tiempo)}</span><span class="enlace-flecha" aria-hidden="true">Ver detalle →</span></div>
              </div>
            </button>`;
          }).join('')}
        </div>
      </section>

      <section class="wrap seccion">
        <div class="oso">
          <img src="/img/oso.jpg" alt="Oso andino caminando entre el páramo" loading="lazy">
          <div>
            <h2>${esc(CFG.areaProtegida.replace(/^PNN\s*/, ''))} es hogar del oso andino</h2>
            <p>Tu visita ayuda a protegerlo. Los guías registran avistamientos, huellas y amenazas, y alimentan el monitoreo que lidera Parques.</p>
            <p><b>Sé realista:</b> el oso es tímido y verlo es poco frecuente. Lo que sí podrás encontrar con tu guía son sus rastros: huellas, rascaderos y restos de las plantas que come. Si lo ves, mantén 20 metros, no corras y no tomes selfies.</p>
          </div>
        </div>
      </section>

      <section class="wrap seccion" id="como-funciona">
        <h2 style="margin-bottom:24px">Reserva en un solo lugar</h2>
        <div class="rejilla-4">
          <div><div class="paso-num">1</div><div class="paso-tit">Elige ruta y fecha</div><p class="paso-txt">Los cupos se calculan para proteger el hábitat del oso.</p></div>
          <div><div class="paso-num">2</div><div class="paso-tit">Elige tu guía</div><p class="paso-txt">Verás primero a quienes tienen el turno. Cada guía indica si es local o externo.</p></div>
          <div><div class="paso-num">3</div><div class="paso-tit">${CFG.modoReserva === 'solicitud' ? 'Envía tu solicitud' : 'Paga en línea'}</div><p class="paso-txt">${CFG.modoReserva === 'solicitud' ? 'Parques confirma tu cupo y te indica cómo pagar.' : 'Pago por PSE.'} La póliza de accidentes y rescate se emite sola con tu pago.</p></div>
          <div><div class="paso-num">4</div><div class="paso-tit">Preséntate a la inducción</div><p class="paso-txt">Lleva tu confirmación y tu guía al puesto de control. La póliza ya va incluida.</p></div>
        </div>
      </section>
    </main>
    ${pie()}`;
  }

  // ---------- Pantalla: ruta ----------
  function vistaRuta() {
    const r = rutaActual();
    const f = fecha();
    const g = guiaActual();
    const c = calculo();
    const reservable = rutaReservable(r);
    const exceso = reservable && c.totalPersonas > r.cupos;
    const b = insigniaRuta(r);
    const turnos = turnosDeRuta(r.id);
    const idiomas = [...new Set(guiasDeRuta(r.id).flatMap((x) => x.idiomas))];
    const idioma = idiomas.includes(state.idioma) ? state.idioma : 'Español';
    const todos = guiasDeRuta(r.id).filter((x) => x.idiomas.includes(idioma));
    const guias = state.verTodos ? todos : todos.slice(0, GUIAS_VISIBLES);
    const ocultos = todos.length - guias.length;
    const reglas = [...CFG.reglasGenerales, ...(r.reglasExtra || [])];

    return `${encabezado('ruta')}
    <main class="wrap principal">
      <nav class="miga" aria-label="Ruta de navegación"><button class="btn-texto" style="text-decoration:none" data-action="inicio-rutas">Rutas</button> / ${esc(r.nombre)}</nav>
      <div class="columnas">
        <div class="col-izq">
          <div class="portada-ruta">
            <img src="${esc(r.img)}" alt="${esc(r.imgAlt || '')}" style="object-position:${esc(r.imgPos || 'center')}">
            <div><h1>${esc(r.nombre)}</h1><p>Sector ${esc(r.sector)} · ${esc(r.municipio)}${r.puntoControl ? ` · ${esc(r.puntoControl.nombre)}${r.puntoControl.altura ? `, ${esc(r.puntoControl.altura)}` : ''}` : ''}</p></div>
          </div>
          ${galeriaRuta(r)}
          ${!reservable ? `<div class="alerta aviso"><b>${r.estado === 'suspendida' ? 'Ruta suspendida por Parques.' : 'Sin cupos para esta fecha.'}</b> ${r.estado === 'suspendida' ? 'No se reciben reservas por ahora.' : 'Prueba con otra fecha u otra ruta.'}</div>` : ''}
          <div class="rejilla-4 datos-ruta">
            <div class="tarjeta dato"><div class="dato-k">DIFICULTAD</div><div class="h dato-v">${esc(r.dificultad)}</div></div>
            <div class="tarjeta dato"><div class="dato-k">RECORRIDO</div><div class="h dato-v">${esc(r.tiempo)}</div></div>
            <div class="tarjeta dato"><div class="dato-k">DISTANCIA</div><div class="h dato-v">${esc(r.distancia)}</div></div>
            <div class="tarjeta dato"><div class="dato-k">CUPOS ${esc(f.mini)}</div><div class="h dato-v">${reservable ? `${r.cupos} de ${r.capacidad}` : b.txt}</div></div>
          </div>
          <section class="info-sendero" aria-label="Información del sendero">
            ${desplegable(`recorrido-${r.id}`, 'El recorrido', r.recorrido ? `${r.recorrido.mapa ? 'Mapa' : 'Esquema'} y ${r.recorrido.paradas.length} paradas · ${esc(r.distancia)} · ${esc(r.tiempo)}` : 'Por confirmar con Parques', seccionRecorrido(r))}
            ${r.actividades && r.actividades.length ? desplegable(`actividades-${r.id}`, 'Actividades en esta ruta', `${r.actividades.length} ${r.actividades.length === 1 ? 'actividad' : 'actividades'}: ${esc(r.actividades.slice(0, 2).join(', '))}${r.actividades.length > 2 ? '…' : ''}`, `<div class="chips">${r.actividades.map((a) => `<span class="chip-estatico">${esc(a)}</span>`).join('')}</div>`) : ''}
            ${desplegable('oso', '¿Veré al oso andino?', 'Es poco frecuente verlo; lo probable es encontrar sus rastros', `<p class="desp-texto">${TEXTO_OSO}</p>`)}
            ${desplegable('reglas', 'Reglas de la ruta', `${reglas.length} reglas: sin plásticos de un solo uso, mascotas ni drones; no salir del sendero`, `<ul class="desp-lista">${reglas.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)}
          </section>
          ${reservable ? `<section aria-labelledby="tit-guias">
            <div class="seccion-cab" style="margin-bottom:0">
              <div><h2 id="tit-guias" class="h" style="font-size:28px">Elige tu guía</h2>
              <p class="muted" style="font-size:14px;margin:6px 0 0;max-width:560px;line-height:1.5">Ordenados por turno, no por calificación: primero ves a quienes les corresponde guiar, para repartir el trabajo entre la comunidad.${CFG.mostrarAvisoEjemplo ? ' Calificaciones y comentarios de ejemplo.' : ''}</p></div>
              <div class="chips" role="group" aria-label="Idioma del guía">${idiomas.map((l) => `<button class="chip" data-action="idioma" data-valor="${esc(l)}" data-k="idioma-${esc(l)}" aria-pressed="${idioma === l}">${esc(l)}</button>`).join('')}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;margin-top:16px">
              ${guias.map((x) => {
                const on = x.id === state.sel;
                const coms = x.comentarios || [];
                return `<div class="tarjeta guia" data-elegido="${on}">
                  ${avatarGuia(x)}
                  <div class="guia-info">
                    <div class="guia-nombre"><span class="h">${esc(x.nombre)}</span>${etiquetaGuia(x)}</div>
                    <div class="guia-rol">${esc(x.rol)}</div>
                    <div class="guia-meta">${esc(metaGuia(x))}</div>
                    ${resumenGuia(x)}
                  </div>
                  <div class="guia-turno${x.externo ? ' externo' : ''}"><b>${esc(turnos[x.id])}</b>${esc(x.nota)}</div>
                  <button class="btn ${on ? 'btn-primario' : 'btn-borde'}" data-action="guia" data-id="${esc(x.id)}" data-k="guia-${esc(x.id)}" aria-pressed="${on}">${on ? 'Elegido' : 'Elegir'}<span class="sr-only"> a ${esc(x.nombre)}</span></button>
                  <div class="guia-extra">
                    ${desplegable(`perfil-${x.id}`, 'Conoce sobre mí', `Presentación, calificaciones por tema y ${coms.length} ${coms.length === 1 ? 'comentario' : 'comentarios'}`, perfilGuia(x), { clase: 'desp-perfil' })}
                  </div>
                </div>`;
              }).join('')}
            </div>
            ${todos.length > GUIAS_VISIBLES ? `<div class="ver-mas">
              <span class="small muted">Mostrando ${guias.length} de ${todos.length} guías${idioma !== 'Español' ? ` que hablan ${esc(idioma.toLowerCase())}` : ''}.</span>
              <button class="btn btn-borde" data-action="ver-todos" data-k="ver-todos" aria-expanded="${!!state.verTodos}">${state.verTodos ? 'Mostrar menos guías' : `Ver ${ocultos} guías más`}</button>
            </div>` : ''}
          </section>` : ''}
        </div>
        <aside class="col-der" aria-label="Resumen de tu reserva">
          <div class="tarjeta resumen">
            <div class="h titulo">Tu reserva</div>
            ${fila('Fecha', esc(f.corta), 'fila-fuerte')}
            ${fila('Personas', c.totalPersonas, 'fila-fuerte')}
            <button class="btn-texto" style="font-size:14px" data-action="inicio-buscador">Cambiar fecha o personas</button>
            ${reservable ? `${fila('Guía', `${esc(g.nombre)} (${g.externo ? 'externo' : 'local'})`, 'fila-fuerte')}
            <div class="separador">${filasCosto(c, g)}</div>
            <div class="small muted">${g.externo ? (c.recargo > 0 ? 'El recargo se registra aparte y va completo al fondo de conservación del oso andino.' : 'La guianza la recibe la agencia aliada del guía externo.') : 'El pago de la guianza llega directamente a la organización comunitaria, sin intermediarios.'}</div>
            ${exceso ? `<div class="alerta aviso">Solo quedan ${r.cupos} cupos para esta fecha. Reduce el número de personas.</div>` : ''}
            ${c.salida === 'privada' && c.totalPersonas <= C.maxGrupo ? `<div class="small nota-compartida">¿Son ${C.maxGrupo} o menos? En el siguiente paso pueden elegir <b>salida compartida</b> con otros visitantes y pagar ${fmt(C.tarifaPersona)} de guianza por persona.</div>` : ''}
            <button class="btn btn-primario" data-action="reservar" data-k="reservar"${exceso ? ' disabled' : ''}>Continuar con la reserva</button>` : '<div class="alerta apagado">Esta ruta no recibe reservas para la fecha elegida.</div>'}
          </div>
        </aside>
      </div>
    </main>
    ${visorFoto(r)}`;
  }

  // ---------- Pantalla: reserva ----------
  function vistaReserva() {
    const r = rutaActual();
    const f = fecha();
    const g = guiaActual();
    const c = calculo();
    const exceso = c.totalPersonas > r.cupos;
    const errs = state.errores;
    const solicitud = CFG.modoReserva === 'solicitud';
    const campo = (id, label, tipo, auto, extra = '') => `<label class="campo">${label}<input id="resp-${id}" type="${tipo}" autocomplete="${auto}" data-field="${id}" value="${esc(state.resp[id])}" required${extra}></label>`;
    const notaVeh = [r.notaVehiculos, CFG.notaVehiculosGeneral].filter(Boolean).join(' ');

    return `${encabezado('reserva')}
    <main class="wrap principal" style="padding-top:32px">
      <h1 class="h" style="font-size:clamp(28px,5vw,36px)">Completa tu reserva</h1>
      <p class="muted" style="margin:6px 0 0">${esc(r.nombre)} · ${esc(f.corta)} · Ingreso por ${esc(punto(r))}</p>
      <div class="columnas" style="margin-top:24px">
        <form class="col-izq" style="gap:20px" id="form-reserva" novalidate>
          ${CFG.pedirDatosResponsable ? `<section class="tarjeta form-seccion">
            <h2>Responsable de la reserva</h2>
            <div class="form-fila">
              ${campo('nombre', 'Nombre completo', 'text', 'name', ' minlength="3" maxlength="120"')}
              ${campo('documento', 'Cédula o NIT', 'text', 'off', ' inputmode="numeric" maxlength="30"')}
              ${campo('correo', 'Correo electrónico', 'email', 'email', ' maxlength="120"')}
              ${campo('telefono', 'Teléfono de contacto', 'tel', 'tel', ' maxlength="30"')}
            </div>
          </section>` : ''}
          <section class="tarjeta form-seccion">
            <h2>Fecha de visita</h2>
            <label class="campo" style="margin-top:14px;max-width:320px">Día<select data-action="fecha" data-k="fecha-reserva">${opcionesFecha()}</select></label>
          </section>
          <section class="tarjeta form-seccion">
            <h2>¿Quiénes van?</h2>
            <p class="muted" style="font-size:14px;margin:6px 0 0;line-height:1.5">Indica cuántas personas hay en cada rango de edad. La tarifa de ingreso depende de la edad y la nacionalidad.</p>
            <div style="margin-top:10px">
              ${T.categorias.map((cat, i) => `<div class="categoria">
                <div class="categoria-info"><div style="font-weight:600">${esc(cat.label)}</div><div class="small muted" style="margin-top:2px">${esc(cat.desc)}</div></div>
                <div class="categoria-precio">${fmt(cat.tarifa)} c/u</div>
                <div class="contador" role="group" aria-label="${esc(cat.label)}">
                  <button type="button" data-action="edad" data-i="${i}" data-d="-1" data-k="menos-${i}" aria-label="Quitar ${esc(cat.label.toLowerCase())}"${state.a[i] === 0 || c.totalPersonas <= 1 ? ' disabled' : ''}>−</button>
                  <output aria-live="polite">${state.a[i]}</output>
                  <button type="button" class="mas" data-action="edad" data-i="${i}" data-d="1" data-k="mas-${i}" aria-label="Añadir ${esc(cat.label.toLowerCase())}"${state.a[i] >= CFG.maxPorCategoria ? ' disabled' : ''}>+</button>
                </div>
              </div>`).join('')}
            </div>
            <div style="border-top:1px solid var(--linea);padding-top:14px;font-size:14px;color:var(--texto3);line-height:1.5"><b>${c.totalPersonas} ${c.totalPersonas === 1 ? 'persona' : 'personas'}</b> · ${c.guias === 1 ? `un guía alcanza (máximo ${T.maxPorGuia} personas por guía)` : `el parque exige un guía por cada ${T.maxPorGuia} personas: tu grupo necesita <b>${c.guias} guías</b>${c.salida === 'privada' ? ` y la guianza es de ${fmt(c.guianza)}` : ''}`}.</div>
            ${exceso ? `<div class="alerta aviso" style="margin-top:12px">Solo quedan ${r.cupos} cupos en esta ruta para la fecha elegida.</div>` : ''}
          </section>
          ${seccionSalida(r, c)}
          <section class="tarjeta form-seccion">
            <h2>¿Ingresarán con vehículo?</h2>
            <p class="muted" style="font-size:14px;margin:6px 0 0;line-height:1.5">Se cobra una tarifa por vehículo. Si no llevan, elige “Sin vehículo”.</p>
            <div class="opciones" role="group" aria-label="Vehículo">
              ${T.vehiculos.map((v, i) => `<button type="button" class="opcion" data-action="vehiculo" data-i="${i}" data-k="veh-${i}" aria-pressed="${state.veh === i}">${esc(v.label)}${v.tarifa ? ' · ' + fmt(v.tarifa) : ''}</button>`).join('')}
            </div>
            ${notaVeh ? `<p class="small muted" style="margin:12px 0 0">${esc(notaVeh)}</p>` : ''}
          </section>
          <section class="tarjeta form-seccion">
            <h2>Tu guía</h2>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin-top:14px">
              ${avatarGuia(g)}
              <div class="guia-info"><div class="guia-nombre"><span class="h">${esc(g.nombre)}</span>${etiquetaGuia(g)}</div><div class="guia-rol">${esc(g.rol)}</div>${resumenGuia(g)}</div>
              <button type="button" class="btn btn-borde" data-action="cambiar-guia" data-k="cambiar-guia">Cambiar guía</button>
            </div>
            <p style="font-size:14px;line-height:1.5;color:var(--texto3);margin:12px 0 0">${g.externo ? `${fem(g, 'Guía externo autorizado', 'Guía externa autorizada')} por Parques dentro del 20 % de cupo para guías externos.${T.recargoPct > 0 ? ` Se suma un recargo del ${T.recargoPct} % sobre la tarifa de guianza, que se registra aparte para conservación.` : ''}` : `${fem(g, 'Guía comunitario', 'Guía comunitaria')} con certificación de ecoturismo comunitario. El pago llega directo a la organización, sin intermediarios.`}</p>
            ${c.guias > 1 ? `<div class="alerta aviso" style="margin-top:12px">Tu grupo de ${c.totalPersonas} personas necesita <b>${c.guias} guías</b>, porque el parque exige un guía por cada ${T.maxPorGuia} personas. ${esc(g.nombre)} lidera el recorrido y se ${c.guias - 1 === 1 ? 'suma el siguiente guía' : 'suman los siguientes guías'} en turno disponible${c.guias - 1 === 1 ? '' : 's'}.</div>` : ''}
            <div class="desp-grupo">
              ${desplegable(`perfil-reserva-${g.id}`, 'Conoce sobre mí', 'Presentación, calificaciones y comentarios', perfilGuia(g), { clase: 'desp-perfil' })}
              ${desplegable('politica-guia', '¿Y si tu guía no puede ir?', 'Te asignamos el siguiente guía en turno y tú decides', politicaGuia(''))}
            </div>
          </section>
          <section class="tarjeta form-seccion">
            <h2>Póliza de accidentes y rescate</h2>
            <div class="incluida">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" style="flex:0 0 22px"><circle cx="11" cy="11" r="10" fill="#14532D"/><path d="M6 11.5 L9.5 15 L16 7.5" fill="none" stroke="#DDEFE3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <div><b>Incluida en tu pago.</b> Se emite automáticamente para ${c.totalPersonas === 1 ? 'la persona' : `las ${c.totalPersonas} personas`} con una aseguradora aliada y llega a tu correo junto con la confirmación. No tienes que elegirla ni subir nada.</div>
            </div>
            ${detallePoliza('reserva')}
            <label class="check" style="margin-top:18px"><input type="checkbox" data-check="acepta" data-k="acepta"${state.acepta ? ' checked' : ''}>Acepto las condiciones de ingreso: no plásticos de un solo uso, 20 m de distancia al oso andino, no salir de los senderos.</label>
            ${CFG.pedirDatosResponsable ? `<label class="check" style="margin-top:12px"><input type="checkbox" data-check="autoriza" data-k="autoriza"${state.autoriza ? ' checked' : ''}>Autorizo el tratamiento de mis datos personales (Ley 1581 de 2012) solo para gestionar esta reserva, la póliza y el ingreso al área protegida.</label>` : ''}
          </section>
        </form>
        <aside class="col-der" aria-label="Resumen del pago">
          <div class="tarjeta resumen">
            <div class="h titulo">¿A dónde va tu pago?</div>
            ${filasCosto(c, g, { detalle: true })}
            ${errs.length ? `<div class="alerta alerta-error" role="alert"><b>Revisa lo siguiente:</b><ul>${errs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
            <button class="btn btn-primario" data-action="pagar" data-k="pagar"${state.enviando || exceso ? ' disabled' : ''}>${state.enviando ? 'Registrando…' : solicitud ? 'Enviar solicitud de reserva' : 'Pagar con PSE'}</button>
            ${!solicitud && CFG.mostrarAvisoEjemplo ? '<div class="small muted">Pago simulado: esta versión registra la reserva pero no cobra.</div>' : ''}
            <div class="small muted">También puedes pagar por consignación o desde una organización comunitaria si reservas por teléfono o en persona. Los operadores aliados reservan aquí con las mismas tarifas.</div>
          </div>
          ${T.recargoPct > 0
            ? '<div class="caja-oscura"><div class="h">Tu aporte al oso andino</div>El fondo financia el monitoreo del oso, la prevención de conflictos con ganadería y cultivos, y la restauración del hábitat. Cada año se publica cuánto se recaudó y en qué se usó.</div>'
            : '<div class="caja-oscura"><div class="h">Tu visita y el oso andino</div>Durante el recorrido, tu guía registra avistamientos, huellas y amenazas. Esa información alimenta el monitoreo del oso que lidera Parques.</div>'}
        </aside>
      </div>
    </main>`;
  }

  // ---------- Pantalla: experiencia ----------
  function vistaExperiencia() {
    const x = expActual();
    const r = x.ruta && CFG.rutas.find((y) => y.id === x.ruta);
    const reservable = !x.nueva && r && rutaReservable(r);
    let accion;
    if (x.nueva) accion = `<div class="alerta aviso"><b>Nueva · en evaluación.</b> La comunidad la propuso y Parques está revisando que sea compatible con el hábitat del oso. Todavía no se puede reservar.</div>`;
    else if (reservable) accion = `<button class="btn btn-primario" data-action="ruta" data-id="${esc(r.id)}" data-k="exp-reservar">Reservar en ${esc(r.nombre)}</button>
      <p class="small muted" style="margin:8px 0 0">Se reserva junto con el ingreso a la ruta. Al elegir tu guía, busca a quienes tienen esta especialidad.</p>`;
    else if (r) accion = `<div class="alerta apagado">La ruta ${esc(r.nombre)} no tiene cupos para la fecha elegida. Prueba con otra fecha.</div>`;
    else accion = `<div class="alerta apagado">Esta experiencia se reserva por teléfono o correo: ${esc(CFG.contacto.celular)} · <a href="mailto:${esc(CFG.contacto.correo)}">${esc(CFG.contacto.correo)}</a></div>`;
    return `${encabezado('ruta')}
    <main class="wrap principal" style="max-width:860px">
      <nav class="miga" aria-label="Ruta de navegación"><button class="btn-texto" style="text-decoration:none" data-action="inicio-experiencias">Experiencias</button> / ${esc(x.titulo)}</nav>
      <div class="portada-ruta" style="margin-top:16px">
        ${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}
        <div><h1>${esc(x.titulo)}</h1><p>${esc(x.lugar)} · ${esc(x.tiempo)}</p></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:20px;margin-top:20px">
        <div><span class="insignia-texto ${x.nueva ? 'aviso' : 'ok'}">${x.nueva ? 'Nueva · en evaluación' : 'En inventario oficial'}</span></div>
        <section class="tarjeta bloque">
          <h2>De qué se trata</h2>
          <p style="margin:10px 0 0;font-size:15px;line-height:1.6;color:var(--texto3)">${esc(x.descripcion || x.quien)}</p>
          <p style="margin:10px 0 0;font-size:15px;line-height:1.6;color:var(--texto3)"><b>Quién la guía:</b> ${esc(x.quien)}</p>
          ${r ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.6;color:var(--texto3)"><b>Dónde:</b> ${esc(r.nombre)} · sector ${esc(r.sector)}</p>` : ''}
        </section>
        ${x.incluye && x.incluye.length ? `<section class="tarjeta bloque"><h2>Qué incluye</h2><ul>${x.incluye.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>${CFG.mostrarAvisoEjemplo ? '<p class="small muted" style="margin:8px 0 0">Detalle de ejemplo, por confirmar con la comunidad.</p>' : ''}</section>` : ''}
        ${x.tenEnCuenta ? `<div class="alerta aviso"><b>Ten en cuenta:</b> ${esc(x.tenEnCuenta)}</div>` : ''}
        <div>${accion}</div>
      </div>
    </main>
    ${pie()}`;
  }

  // ---------- Pantalla: confirmación ----------
  function vistaConfirmacion() {
    const k = state.conf;
    const r = CFG.rutas.find((x) => x.id === k.ruta);
    const g = CFG.guias.find((x) => x.id === k.guia);
    const f = CFG.fechas.find((x) => x.iso === k.fecha);
    const c = k.calculo;
    const veh = T.vehiculos[k.vehiculo];
    const solicitud = CFG.modoReserva === 'solicitud';
    const qr = '<svg width="120" height="120" viewBox="0 0 96 96" role="img" aria-label="Código QR de ejemplo"><rect width="96" height="96" fill="#FFFFFF"/><g fill="#1C2421"><rect x="4" y="4" width="28" height="28"/><rect x="64" y="4" width="28" height="28"/><rect x="4" y="64" width="28" height="28"/><rect x="40" y="8" width="8" height="8"/><rect x="40" y="24" width="16" height="8"/><rect x="40" y="40" width="8" height="16"/><rect x="56" y="48" width="8" height="8"/><rect x="72" y="44" width="16" height="8"/><rect x="44" y="64" width="16" height="8"/><rect x="68" y="64" width="8" height="24"/><rect x="48" y="80" width="12" height="8"/><rect x="8" y="40" width="16" height="8"/></g><g fill="#FFFFFF"><rect x="10" y="10" width="16" height="16"/><rect x="70" y="10" width="16" height="16"/><rect x="10" y="70" width="16" height="16"/></g><g fill="#1C2421"><rect x="14" y="14" width="8" height="8"/><rect x="74" y="14" width="8" height="8"/><rect x="14" y="74" width="8" height="8"/></g></svg>';

    return `${encabezado('conf')}
    <main class="confirmacion">
      <div>
        <div class="estado">${CHECK}${solicitud ? 'Solicitud recibida' : CFG.mostrarAvisoEjemplo ? 'Pago recibido (simulado)' : 'Pago recibido'}</div>
        <h1 class="h">${solicitud ? 'Solicitud de reserva registrada' : 'Reserva confirmada'}</h1>
        <p class="muted" style="margin:6px 0 0">N.º ${esc(k.numero)} · ${solicitud ? 'Parques te contactará para confirmar el cupo y el pago.' : 'Guarda este número y preséntalo en el puesto de control.'}</p>
        ${CFG.mostrarAvisoEjemplo ? '<p class="small muted" style="margin:6px 0 0">Versión de prueba: no se realizó ningún cobro ni se envió correo.</p>' : ''}
      </div>
      <section class="encuesta-cta" aria-labelledby="tit-cta">
        <div>
          <h2 id="tit-cta" class="h">¿Nos ayudas a mejorar?</h2>
          <p>Cuéntanos cómo te fue con la reserva. La encuesta toma unos 5 minutos.</p>
        </div>
        <button class="btn btn-ocre" data-action="encuesta" data-k="cta-encuesta">Llenar encuesta</button>
      </section>
      <section class="tarjeta conf-resumen">
        ${qr}
        <div>
          ${fila('Ruta', esc(r.nombre), 'fila-fuerte')}
          ${fila('Fecha', esc(f ? f.corta : k.fecha), 'fila-fuerte')}
          ${fila('Personas', c.totalPersonas, 'fila-fuerte')}
          <div class="fila fila-fuerte" style="align-items:center"><span>Tu guía</span><span style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end">${avatarGuia(g, 'avatar-mini')}${esc(g.nombre)} ${etiquetaGuia(g)}</span></div>
          ${fila('Vehículo', esc(veh.label) + (veh.tarifa ? ' · ' + fmt(c.vehiculo) : ''), 'fila-fuerte')}
          ${fila('Tipo de salida', c.salida === 'compartida' ? 'Compartida con otros visitantes' : 'Privada · solo tu grupo', 'fila-fuerte')}
          ${c.recargo > 0 ? fila(`Recargo de conservación ${T.recargoPct} %`, fmt(c.recargo), 'fila-recargo') : ''}
          <div class="fila" style="border-top:1px solid var(--linea);padding-top:10px"><span>${solicitud ? 'Total a pagar' : 'Total pagado'}</span><span style="font-weight:700">${fmt(c.total)}</span></div>
        </div>
      </section>
      ${c.salida === 'compartida' ? `<section class="tarjeta bloque"><h2 style="font-size:19px">Tu salida compartida</h2>${bloqueCompartida(r.id, Math.max(0, CFG.fechas.findIndex((x) => x.iso === k.fecha)), c.totalPersonas, T.guianza)}</section>` : ''}
      <div class="conf-cols">
        <section class="tarjeta bloque desp-grupo">
          ${desplegable('conf-oso', 'Qué esperar: ¿veré al oso?', 'Es poco frecuente; lo probable es ver sus rastros', `<p class="desp-texto">${TEXTO_OSO}</p>`)}
          ${desplegable('conf-guia', 'Si tu guía no puede asistir', 'Suplente en turno, cambio de fecha o reembolso', politicaGuia(''))}
        </section>
      </div>
      <div class="conf-cols">
        <section class="tarjeta bloque">
          <h2 style="font-size:19px">Llévalo al puesto de control</h2>
          <ul><li>Esta confirmación</li><li>Comprobante de pago, digital o impreso</li><li>Tu póliza de accidentes y rescate (incluida en el pago; llega a tu correo)</li><li>A tu guía, que te acompaña todo el recorrido</li></ul>
          ${detallePoliza('conf')}
        </section>
        <section class="tarjeta bloque">
          <h2 style="font-size:19px">Inducción e ingreso</h2>
          <p style="margin:12px 0 0;font-size:15px;line-height:1.7;color:var(--texto3)">${r.puntoControl ? `${esc(r.puntoControl.nombre)}, ${esc(r.puntoControl.municipio)}${r.puntoControl.altura ? ` · ${esc(r.puntoControl.altura)}` : ''}` : 'Punto de inducción por confirmar con Parques'}<br>Ingreso: ${esc(CFG.horarios.pasadia)}${r.recorrido && r.recorrido.horario ? `<br>Horario del sendero: ${esc(r.recorrido.horario)}` : ''}<br>Salida del área protegida: ${esc(CFG.horarios.salida)}<br>La inducción es obligatoria antes de entrar.</p>
        </section>
      </div>
      <div class="acciones">
        <button class="btn btn-primario" data-action="nueva" data-k="nueva">Volver al inicio</button>
        <button class="btn btn-borde" data-action="imprimir">Imprimir</button>
        <button class="btn btn-borde" data-action="encuesta">Llenar encuesta</button>
      </div>
    </main>
    ${pie()}`;
  }

  // ---------- Pantalla: encuesta ----------
  function campoEncuesta(c, n) {
    const r = state.enc.resp;
    const v = r[c.id];
    const leyenda = c.label ? `<legend class="campo-leyenda">${esc(c.label)}</legend>` : `<legend class="sr-only">Pregunta ${n}</legend>`;
    if (c.tipo === 'texto') {
      return `<label class="campo campo-abierto"><span class="sr-only">Respuesta a la pregunta ${n}</span><textarea rows="4" maxlength="2000" data-enc-texto="${c.id}" placeholder="Escribe aquí la respuesta">${esc(v || '')}</textarea></label>`;
    }
    const multiple = c.tipo === 'checkbox';
    const opciones = c.otro ? [...c.opciones, Encuesta.OTRO] : c.opciones;
    const marcada = (o) => (multiple ? Array.isArray(v) && v.includes(o) : v === o);
    const conOtro = c.otro && marcada(Encuesta.OTRO);
    return `<fieldset class="grupo${c.horizontal ? ' grupo-horizontal' : ''}">
      ${leyenda}
      ${opciones.map((o, i) => `<label class="opcion-enc"><input type="${multiple ? 'checkbox' : 'radio'}" name="${c.id}" value="${esc(o)}" data-enc-${multiple ? 'check' : 'radio'}="${c.id}" data-k="${c.id}-${i}"${marcada(o) ? ' checked' : ''}><span>${esc(o)}${o === Encuesta.OTRO ? ':' : ''}</span></label>`).join('')}
      ${conOtro ? `<label class="campo" style="margin-top:6px"><span class="sr-only">Cuál otra opción</span><input type="text" maxlength="200" data-enc-texto="${c.id}_otro" value="${esc(r[c.id + '_otro'] || '')}" placeholder="¿Cuál?"></label>` : ''}
    </fieldset>`;
  }

  function vistaEncuesta() {
    const e = state.enc;
    if (state.encOk) {
      return `${encabezado('conf')}
      <main class="confirmacion">
        <div>
          <div class="estado">${CHECK}Encuesta registrada</div>
          <h1 class="h">¡Gracias por tu tiempo!</h1>
          <p class="muted" style="margin:6px 0 0">Código de la encuesta: <b>${esc(state.encOk.id)}</b>. Tus respuestas ayudan a ajustar la plataforma con las comunidades y Parques.</p>
        </div>
        <div class="acciones">
          <button class="btn btn-primario" data-action="inicio" data-k="enc-inicio">Volver al inicio</button>
          <button class="btn btn-borde" data-action="otra-encuesta" data-k="otra-encuesta">Llenar otra encuesta</button>
        </div>
      </main>
      ${pie()}`;
    }
    const rol = Encuesta.roles.find((x) => x.id === e.rol);
    const sec = rol && Encuesta.secciones[rol.seccion];
    const errs = state.encErrores;
    return `${encabezado('conf')}
    <main class="wrap principal encuesta" style="max-width:860px">
      ${state.conf ? '<nav class="miga" aria-label="Ruta de navegación"><button class="btn-texto" style="text-decoration:none" data-action="volver-conf">Mi reserva</button> / Encuesta</nav>' : ''}
      <h1 class="h" style="font-size:clamp(28px,5vw,36px);margin-top:12px">Encuesta del piloto</h1>
      <p class="muted" style="margin:6px 0 0;line-height:1.5">Guías del Oso Andino · ${esc(CFG.areaProtegida)}. Primero completa la ficha y elige tu rol: según el rol verás las preguntas para visitantes o para guías.</p>
      <form id="form-encuesta" novalidate style="display:flex;flex-direction:column;gap:20px;margin-top:24px">
        <section class="tarjeta form-seccion">
          <h2>Sección A. Ficha de trazabilidad</h2>
          <p class="small muted" style="margin:6px 0 0">Diligenciar antes de iniciar para garantizar respaldo verificable de cada aplicación.</p>
          <div class="form-fila">
            <div class="campo"><span>ID encuesta / código</span><div class="valor-fijo">${esc(CFG.encuestaPrefijo)}____ <span class="small muted">(se asigna al enviar)</span></div></div>
            <label class="campo">Fecha<input type="date" data-enc-a="fecha" value="${esc(e.fecha)}" max="${hoyLocal()}" required></label>
          </div>
          <div class="form-fila">
            <label class="campo">Nombre del actor<input type="text" autocomplete="name" maxlength="120" data-enc-a="nombre" value="${esc(e.nombre)}" required></label>
            ${e.reserva ? `<div class="campo"><span>N.º de reserva</span><div class="valor-fijo">${esc(e.reserva)}</div></div>` : ''}
          </div>
          <fieldset class="grupo" style="margin-top:16px">
            <legend class="campo-leyenda">Rol del actor real</legend>
            ${Encuesta.roles.map((x) => `<label class="opcion-enc"><input type="radio" name="enc-rol" value="${x.id}" data-enc-rol data-k="rol-${x.id}"${e.rol === x.id ? ' checked' : ''}><span>${esc(x.label)}</span></label>`).join('')}
          </fieldset>
        </section>
        ${sec ? `<section class="tarjeta form-seccion">
          <h2>${esc(sec.titulo)}</h2>
          <p class="small muted" style="margin:6px 0 0">${esc(sec.intro)}</p>
          ${sec.preguntas.filter((p) => Encuesta.aplica(p, e.resp)).map((p) => `<div class="pregunta${p.dimension ? '' : ' pregunta-seguida'}">
            ${p.dimension ? `<div class="dimension">Dimensión evaluada: ${esc(p.dimension)}</div>` : ''}
            <h3 class="pregunta-texto">${esc(p.n)}. ${esc(p.texto)}</h3>
            ${p.campos.map((c) => campoEncuesta(c, p.n)).join('')}
          </div>`).join('')}
        </section>` : '<div class="alerta apagado">Elige el rol del actor en la sección A para ver las preguntas.</div>'}
        <section class="tarjeta form-seccion">
          <label class="check"><input type="checkbox" data-enc-autoriza data-k="enc-autoriza"${e.autoriza ? ' checked' : ''}>Autorizo el tratamiento de mis datos personales (Ley 1581 de 2012) solo para analizar los resultados de este piloto.</label>
          ${errs.length ? `<div class="alerta alerta-error" role="alert" style="margin-top:16px"><b>Revisa lo siguiente:</b><ul>${errs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          <div class="acciones" style="margin-top:16px">
            <button class="btn btn-primario" data-action="enviar-encuesta" data-k="enviar-encuesta"${state.encEnviando ? ' disabled' : ''}>${state.encEnviando ? 'Enviando…' : 'Enviar encuesta'}</button>
          </div>
        </section>
      </form>
    </main>
    ${pie()}`;
  }

  async function enviarEncuesta() {
    const e = state.enc;
    const cuerpo = { rol: e.rol, nombre: e.nombre, fecha: e.fecha, reserva: e.reserva || null, autorizaDatos: e.autoriza, respuestas: e.resp };
    const errores = Encuesta.validar(cuerpo, hoyLocal());
    if (errores.length) {
      setState({ encErrores: errores });
      return raiz.querySelector('.alerta-error')?.scrollIntoView({ block: 'center' });
    }
    setState({ encEnviando: true, encErrores: [] });
    try {
      const res = await fetch('/api/encuestas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ encEnviando: false, encErrores: data.errores || [data.error || 'No pudimos registrar la encuesta. Intenta de nuevo.'] });
      setState({ encEnviando: false, encOk: { id: data.id }, enc: encVacia() });
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      setState({ encEnviando: false, encErrores: ['Sin conexión. Revisa tu internet e intenta de nuevo.'] });
    }
  }

  // ---------- Render ----------
  let ultimoStep = null;
  let scrollPendiente = null;
  function render() {
    const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    let html;
    if (state.step === 'ruta') html = vistaRuta();
    else if (state.step === 'reserva') html = vistaReserva();
    else if (state.step === 'conf' && state.conf) html = vistaConfirmacion();
    else if (state.step === 'encuesta') html = vistaEncuesta();
    else if (state.step === 'experiencia' && expActual()) html = vistaExperiencia();
    else html = vistaInicio();
    raiz.innerHTML = html;
    const titulos = { home: 'Reserva tu ruta en el ' + CFG.areaProtegida, ruta: rutaActual().nombre, reserva: 'Completa tu reserva', conf: 'Confirmación', encuesta: 'Encuesta del piloto', experiencia: expActual() ? expActual().titulo : '' };
    document.title = 'Guías del Oso Andino · ' + (titulos[state.step] || titulos.home);
    if (foco) {
      const el = raiz.querySelector(`[data-k="${CSS.escape(foco)}"]`);
      if (el && !el.disabled) el.focus({ preventScroll: true });
    }
    const visor = raiz.querySelector('.visor');
    if (visor && !visor.contains(document.activeElement)) visor.querySelector('[data-k="cerrar-foto"]').focus({ preventScroll: true });
    if (state.step !== ultimoStep || scrollPendiente) {
      ultimoStep = state.step;
      const destino = scrollPendiente && document.getElementById(scrollPendiente);
      scrollPendiente = null;
      if (destino) destino.scrollIntoView({ block: 'start', behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function desplazarA(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function validarCliente() {
    const e = [];
    const r = rutaActual();
    if (CFG.pedirDatosResponsable) {
      const p = state.resp;
      if (p.nombre.trim().length < 3) e.push('Escribe el nombre completo del responsable.');
      if (!/^[0-9A-Za-z.\- ]{4,30}$/.test(p.documento.trim())) e.push('Escribe una cédula o NIT válida.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.correo.trim())) e.push('Escribe un correo electrónico válido.');
      if (!/^[0-9+() \-]{7,30}$/.test(p.telefono.trim())) e.push('Escribe un teléfono de contacto válido.');
    }
    if (pax() > r.cupos) e.push(`La ruta solo tiene ${r.cupos} cupos para esta fecha.`);
    if (!state.acepta) e.push('Acepta las condiciones de ingreso.');
    if (CFG.pedirDatosResponsable && !state.autoriza) e.push('Autoriza el tratamiento de datos personales.');
    return e;
  }

  async function enviarReserva() {
    const errores = validarCliente();
    if (errores.length) return setState({ errores });
    setState({ enviando: true, errores: [] });
    try {
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: fecha().iso,
          ruta: state.ruta,
          guia: state.sel,
          personas: state.a,
          vehiculo: state.veh,
          tipo: calculo().salida,
          aceptaCondiciones: state.acepta,
          autorizaDatos: state.autoriza,
          responsable: CFG.pedirDatosResponsable ? state.resp : undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ enviando: false, errores: data.errores || [data.error || 'No pudimos registrar tu reserva. Intenta de nuevo.'] });
      setState({ enviando: false, conf: data, resp: { ...inicial.resp }, acepta: false, autoriza: false }, { render: false });
      ir('conf');
    } catch {
      setState({ enviando: false, errores: ['Sin conexión. Revisa tu internet e intenta de nuevo.'] });
    }
  }

  // ---------- Eventos ----------
  raiz.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action]');
    if (!el || el.tagName === 'SELECT') return;
    const acc = el.dataset.action;
    ev.preventDefault();
    switch (acc) {
      case 'encuesta': {
        if (state.step === 'encuesta' && !state.encOk) return window.scrollTo({ top: 0, behavior: 'instant' });
        const desdeConf = state.step === 'conf' && state.conf;
        const enc = { ...state.enc, reserva: desdeConf ? state.conf.numero : null };
        if (desdeConf && !enc.rol) enc.rol = 'visitante';
        return ir('encuesta', { enc, encOk: null, encErrores: [] });
      }
      case 'volver-conf': return ir('conf');
      case 'experiencia': return ir('experiencia', { exp: el.dataset.id });
      case 'inicio-experiencias': scrollPendiente = 'experiencias'; return ir('home');
      case 'foto': return setState({ foto: Number(el.dataset.i) });
      case 'cerrar-foto': return setState({ foto: null });
      case 'enviar-encuesta': return enviarEncuesta();
      case 'otra-encuesta': return setState({ encOk: null, encErrores: [], enc: encVacia() });
      case 'inicio': return ir('home');
      case 'inicio-rutas': scrollPendiente = 'rutas'; return ir('home');
      case 'inicio-buscador': scrollPendiente = 'buscador'; return ir('home');
      case 'scroll': return desplazarA(el.dataset.target);
      case 'filtro': return setState({ filtro: el.dataset.valor });
      case 'idioma': return setState({ idioma: el.dataset.valor });
      case 'ver-todos': {
        if (state.verTodos) scrollPendiente = 'tit-guias';
        return setState({ verTodos: !state.verTodos });
      }
      case 'ruta': return ir('ruta', { ruta: el.dataset.id, foto: null });
      case 'guia': return setState({ sel: el.dataset.id });
      case 'reservar': return ir('reserva', { errores: [] });
      case 'cambiar-guia': return ir('ruta');
      case 'menos-uno': {
        const i = [1, 0, 2, 3].find((k) => state.a[k] > 0);
        return i === undefined ? undefined : setAge(i, -1);
      }
      case 'mas-adulto': return setAge(1, 1);
      case 'edad': return setAge(Number(el.dataset.i), Number(el.dataset.d));
      case 'vehiculo': return setState({ veh: Number(el.dataset.i) });
      case 'pagar': return enviarReserva();
      case 'imprimir': return window.print();
      case 'nueva': {
        setState({ conf: null, acepta: false, autoriza: false, errores: [], resp: { ...inicial.resp } }, { render: false });
        return ir('home');
      }
    }
  });

  raiz.addEventListener('change', (ev) => {
    const t = ev.target;
    const e = state.enc;
    const toggle = (lista, valor, on) => (on ? [...new Set([...(lista || []), valor])] : (lista || []).filter((x) => x !== valor));
    if (t.dataset.action === 'fecha') setState({ d: Number(t.value) });
    else if (t.dataset.check) setState({ [t.dataset.check]: t.checked, errores: [] });
    else if (t.dataset.tipo !== undefined) setState({ tipo: t.value });
    else if (t.dataset.encRol !== undefined) setState({ enc: { ...e, rol: t.value } });
    else if (t.dataset.encRadio) setState({ enc: { ...e, resp: { ...e.resp, [t.dataset.encRadio]: t.value } } });
    else if (t.dataset.encCheck) setState({ enc: { ...e, resp: { ...e.resp, [t.dataset.encCheck]: toggle(e.resp[t.dataset.encCheck], t.value, t.checked) } } });
    else if (t.dataset.encAutoriza !== undefined) setState({ enc: { ...e, autoriza: t.checked } });
  });

  raiz.addEventListener('input', (ev) => {
    const t = ev.target;
    const e = state.enc;
    if (t.dataset.field) setState({ resp: { ...state.resp, [t.dataset.field]: t.value } }, { render: false });
    else if (t.dataset.encA) setState({ enc: { ...e, [t.dataset.encA]: t.value } }, { render: false });
    else if (t.dataset.encTexto) setState({ enc: { ...e, resp: { ...e.resp, [t.dataset.encTexto]: t.value } } }, { render: false });
  });

  raiz.addEventListener('submit', (ev) => ev.preventDefault());

  // El evento toggle no burbujea: se escucha en captura y solo se guarda el estado, sin volver a pintar.
  raiz.addEventListener('toggle', (ev) => {
    const d = ev.target;
    if (d.dataset && d.dataset.desp) setState({ desp: { ...state.desp, [d.dataset.desp]: d.open } }, { render: false });
  }, true);

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && state.foto !== null && state.foto !== undefined) setState({ foto: null });
  });

  // Botón flotante para volver arriba en páginas largas.
  const arriba = document.getElementById('arriba');
  if (arriba) {
    const mostrar = () => { arriba.hidden = window.scrollY < 600; };
    window.addEventListener('scroll', mostrar, { passive: true });
    arriba.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const destino = raiz.querySelector('h1, .marca');
      if (destino) { destino.setAttribute('tabindex', '-1'); destino.focus({ preventScroll: true }); }
    });
    mostrar();
  }

  const h = leerHash();
  if (h.step === 'reserva' && !rutaReservable(rutaActual())) h.step = 'home';
  state = { ...state, ...h };
  state.sel = guiaParaRuta(state.ruta, state.sel);
  render();
})();
