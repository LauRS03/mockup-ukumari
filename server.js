const path = require('path');
const express = require('express');
const config = require('./config');
const { calcular } = require('./shared/calc');
const Encuesta = require('./shared/encuesta');
const { crearConexion, crearAlmacen } = require('./lib/sheets');

const pub = config.publico;
const ENCABEZADOS_RESERVAS = [
  'Fecha y hora de registro', 'N.º de reserva', 'Fecha de visita', 'Ruta',
  'Jóvenes (5–25)', 'Adultos (25–62)', 'Extranjeros', 'Exentos', 'Total de personas',
  'Vehículo', 'Guía elegido', 'Tipo de guía',
  'Ingreso', 'Póliza', 'Guianza', 'Recargo conservación', 'Total',
  'Vehículo (tarifa)', 'Guías asignados', 'Organización que recibe la guianza', 'Modo',
  'Responsable', 'Documento', 'Correo', 'Teléfono', 'Autorización de datos (Ley 1581)',
  'Tipo de salida'
];
const conexion = crearConexion(config.google);
const almacen = crearAlmacen(conexion, {
  hoja: config.google.hoja,
  encabezados: ENCABEZADOS_RESERVAS,
  numeroInicial: config.reservaNumeroInicial,
  privados: ['Responsable', 'Documento', 'Correo', 'Teléfono'],
  etiqueta: 'Reserva'
});
const almacenEncuestas = crearAlmacen(conexion, {
  hoja: config.google.hojaEncuestas,
  encabezados: Encuesta.encabezados(),
  numeroInicial: config.encuestaNumeroInicial,
  formato: (n) => pub.encuestaPrefijo + String(n).padStart(4, '0'),
  privados: ['Nombre del actor'],
  etiqueta: 'Encuesta'
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY'
  });
  if (config.produccion && req.headers['x-forwarded-proto'] === 'http') {
    return res.redirect(301, 'https://' + req.headers.host + req.originalUrl);
  }
  next();
});

app.use(express.json({ limit: '10kb' }));
// HTML, JS y CSS se revalidan en cada visita (ETag → 304) para que cada despliegue se vea de inmediato.
const SIN_CACHE = 'no-cache';
app.use(express.static(path.join(__dirname, 'public'), {
  cacheControl: false,
  setHeaders(res, archivo) {
    const imagen = /\.(jpe?g|png|webp|gif|svg|ico)$/i.test(archivo);
    res.setHeader('Cache-Control', imagen && config.produccion ? 'public, max-age=3600' : SIN_CACHE);
  }
}));
const compartido = (nombre) => (req, res) => res.sendFile(path.join(__dirname, 'shared', nombre), { cacheControl: false, headers: { 'Cache-Control': SIN_CACHE } });
app.get('/shared/calc.js', compartido('calc.js'));
app.get('/shared/encuesta.js', compartido('encuesta.js'));

app.get('/api/config', (req, res) => res.json(pub));

app.get('/api/salud', (req, res) => res.json({ ok: true, almacen: almacen.modo }));

// Límite simple por IP para el envío de reservas.
const intentos = new Map();
function limitarEnvios(req, res, next) {
  const ahora = Date.now(), ventana = 10 * 60 * 1000, max = 20;
  const lista = (intentos.get(req.ip) || []).filter((t) => ahora - t < ventana);
  if (lista.length >= max) return res.status(429).json({ error: 'Demasiadas solicitudes. Intenta de nuevo en unos minutos.' });
  lista.push(ahora);
  intentos.set(req.ip, lista);
  if (intentos.size > 5000) intentos.clear();
  next();
}

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function validar(body) {
  const errores = [];
  const b = body && typeof body === 'object' ? body : {};

  const fecha = pub.fechas.find((f) => f.iso === b.fecha);
  if (!fecha) errores.push('La fecha de visita no está disponible.');

  const ruta = pub.rutas.find((r) => r.id === b.ruta);
  if (!ruta) errores.push('La ruta no existe.');
  else if (ruta.estado !== 'abierta' || ruta.cupos <= 0) errores.push('La ruta no tiene cupos para esta fecha.');

  const guia = pub.guias.find((g) => g.id === b.guia);
  if (!guia) errores.push('El guía no existe.');
  else if (ruta && guia.rutas && !guia.rutas.includes(ruta.id)) errores.push(`${guia.nombre} no guía la ruta ${ruta.nombre}. Elige otro guía.`);

  const personas = Array.isArray(b.personas) ? b.personas : [];
  const nCats = pub.tarifas.categorias.length;
  if (personas.length !== nCats || !personas.every((n) => Number.isInteger(n) && n >= 0 && n <= pub.maxPorCategoria)) {
    errores.push('Las cantidades de personas no son válidas.');
  }
  const totalPersonas = personas.length === nCats ? personas.reduce((s, n) => s + (Number(n) || 0), 0) : 0;
  if (totalPersonas < 1) errores.push('Debe ir al menos una persona.');
  if (ruta && totalPersonas > ruta.cupos) errores.push(`La ruta solo tiene ${ruta.cupos} cupos para esta fecha.`);

  const vehiculo = Number.isInteger(b.vehiculo) && b.vehiculo >= 0 && b.vehiculo < pub.tarifas.vehiculos.length ? b.vehiculo : null;
  if (vehiculo === null) errores.push('El vehículo no es válido.');

  const tipo = b.tipo === undefined ? 'privada' : b.tipo;
  const comp = pub.tarifas.compartida;
  if (!['privada', 'compartida'].includes(tipo)) errores.push('El tipo de salida no es válido.');
  else if (tipo === 'compartida' && totalPersonas > comp.maxGrupo) errores.push(`La salida compartida es para grupos de hasta ${comp.maxGrupo} personas.`);

  if (b.aceptaCondiciones !== true) errores.push('Debes aceptar las condiciones de ingreso.');

  let responsable = { nombre: '', documento: '', correo: '', telefono: '' };
  if (pub.pedirDatosResponsable) {
    const r = b.responsable && typeof b.responsable === 'object' ? b.responsable : {};
    responsable = {
      nombre: texto(r.nombre, 120),
      documento: texto(r.documento, 30),
      correo: texto(r.correo, 120),
      telefono: texto(r.telefono, 30)
    };
    if (responsable.nombre.length < 3) errores.push('Escribe el nombre completo del responsable.');
    if (!/^[0-9A-Za-z.\- ]{4,30}$/.test(responsable.documento)) errores.push('La cédula o NIT no es válida.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(responsable.correo)) errores.push('El correo electrónico no es válido.');
    if (!/^[0-9+() \-]{7,30}$/.test(responsable.telefono)) errores.push('El teléfono no es válido.');
    if (b.autorizaDatos !== true) errores.push('Debes autorizar el tratamiento de datos personales.');
  }

  return { errores, fecha, ruta, guia, personas, vehiculo, responsable, tipo };
}

function ahoraLocal() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: config.zonaHoraria, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map((x) => [x.type, x.value])
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

app.post('/api/reservas', limitarEnvios, async (req, res) => {
  const v = validar(req.body);
  if (v.errores.length) return res.status(400).json({ error: v.errores.join(' '), errores: v.errores });

  if (config.produccion && almacen.modo === 'demo') {
    return res.status(503).json({ error: 'El servicio de reservas no está configurado. Escríbenos a ' + pub.contacto.correo + '.' });
  }

  const c = calcular(pub.tarifas, v.personas, v.vehiculo, v.guia.externo, v.tipo);
  const veh = pub.tarifas.vehiculos[v.vehiculo];

  try {
    const numero = await almacen.guardar((n) => [
      ahoraLocal(), n, v.fecha.iso, v.ruta.nombre,
      ...v.personas, c.totalPersonas,
      veh.label, v.guia.nombre, v.guia.externo ? 'Externo' : 'Local',
      c.ingreso, c.poliza, c.guianza, c.recargo, c.total,
      c.vehiculo, c.guias, v.guia.organizacion, pub.modoReserva === 'solicitud' ? 'Solicitud' : 'Pago simulado',
      v.responsable.nombre, v.responsable.documento, v.responsable.correo, v.responsable.telefono,
      pub.pedirDatosResponsable ? 'Sí' : 'No aplica',
      c.salida === 'compartida' ? 'Compartida' : 'Privada'
    ]);
    res.status(201).json({ numero, ruta: v.ruta.id, fecha: v.fecha.iso, guia: v.guia.id, personas: v.personas, vehiculo: v.vehiculo, calculo: c });
  } catch (err) {
    console.error('Error guardando la reserva en Google Sheets:', err.message);
    res.status(502).json({ error: 'No pudimos registrar tu reserva. Intenta de nuevo o comunícate al ' + pub.contacto.celular + '.' });
  }
});

app.post('/api/encuestas', limitarEnvios, async (req, res) => {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const errores = Encuesta.validar(b, ahoraLocal().slice(0, 10));
  if (errores.length) return res.status(400).json({ error: errores.join(' '), errores });

  if (config.produccion && almacenEncuestas.modo === 'demo') {
    return res.status(503).json({ error: 'El registro de encuestas no está configurado.' });
  }

  try {
    const id = await almacenEncuestas.guardar((n) => Encuesta.fila(b, { registro: ahoraLocal(), id: n }));
    res.status(201).json({ id });
  } catch (err) {
    console.error('Error guardando la encuesta en Google Sheets:', err.message);
    res.status(502).json({ error: 'No pudimos registrar la encuesta. Intenta de nuevo en unos minutos.' });
  }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: 'Solicitud inválida.' });
  console.error(err);
  res.status(500).json({ error: 'Error interno.' });
});

app.listen(config.port, () => {
  console.log(`Guías del Oso Andino escuchando en http://localhost:${config.port}`);
  if (almacen.modo === 'demo') {
    console.warn('Aviso: GOOGLE_SHEET_ID o GOOGLE_SERVICE_ACCOUNT_JSON vacíos. Las reservas solo se muestran en consola (modo demo).');
  }
});
