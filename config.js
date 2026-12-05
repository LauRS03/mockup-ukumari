const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const env = process.env;

function num(name, def) {
  const raw = env[name];
  if (raw === undefined || raw === '') return def;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0) throw new Error(`La variable ${name} debe ser un número ≥ 0 (valor actual: "${raw}")`);
  return v;
}

function bool(name, def) {
  const raw = env[name];
  if (raw === undefined || raw === '') return def;
  return ['1', 'true', 'si', 'sí', 'yes'].includes(raw.trim().toLowerCase());
}

function str(name, def) {
  const raw = env[name];
  return raw === undefined || raw === '' ? def : raw;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function fecha(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(`Fecha inválida en FECHAS_DISPONIBLES: "${iso}" (usa AAAA-MM-DD)`);
  const d = new Date(iso + 'T12:00:00Z');
  const dia = d.getUTCDate(), mes = d.getUTCMonth(), anio = d.getUTCFullYear(), sem = d.getUTCDay();
  return {
    iso,
    corta: `${DIAS_CORTOS[sem]} ${dia} ${MESES_CORTOS[mes]} ${anio}`,
    larga: `${DIAS[sem]} ${dia} de ${MESES[mes]} de ${anio}`,
    mini: `${dia} ${MESES_CORTOS[mes].toUpperCase()}`
  };
}

const fechas = str('FECHAS_DISPONIBLES', '2026-12-05,2026-12-06,2026-12-12,2026-12-13,2026-12-19,2026-12-20')
  .split(',').map((s) => s.trim()).filter(Boolean).map(fecha);
const fechaPorDefecto = Math.max(0, fechas.findIndex((f) => f.iso === str('FECHA_POR_DEFECTO', '2026-12-12')));

const catalogoPath = path.resolve(__dirname, str('CATALOGO_PATH', 'data/catalogo.json'));
const catalogo = JSON.parse(fs.readFileSync(catalogoPath, 'utf8'));

const recargoPct = num('RECARGO_EXTERNO_PORCENTAJE', 0);

const repartoGuianza = str('REPARTO_GUIANZA', 'Guía:70,Fondo comunitario:20,Formación de guías:5,Gestión de la asociación:5')
  .split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const i = s.lastIndexOf(':');
    const pct = Number(s.slice(i + 1));
    if (i < 1 || !Number.isFinite(pct)) throw new Error(`REPARTO_GUIANZA mal escrito en "${s}" (usa Concepto:porcentaje)`);
    return { concepto: s.slice(0, i).trim(), pct };
  });
if (repartoGuianza.length && repartoGuianza.reduce((t, r) => t + r.pct, 0) !== 100) throw new Error('REPARTO_GUIANZA debe sumar 100');

// Balanza de rotación: primero locales con menos servicios, luego externos.
const porServicios = (a, b) => a.servicios - b.servicios;
const locales = catalogo.guias.filter((g) => !g.externo).sort(porServicios);
const externos = catalogo.guias.filter((g) => g.externo).sort(porServicios);
const guias = [
  ...locales.map((g, i) => ({ ...g, turno: `Turno ${i + 1}`, nota: g.nota || 'Guía comunitario certificado.' })),
  ...externos.map((g) => ({ ...g, turno: g.cupoExterno || 'Cupo externo', nota: [g.nota, recargoPct > 0 ? `Aplica recargo del ${recargoPct} %.` : ''].filter(Boolean).join(' ') }))
];

const config = {
  port: num('PORT', 3000),
  produccion: env.NODE_ENV === 'production',

  google: {
    sheetId: str('GOOGLE_SHEET_ID', ''),
    hoja: str('GOOGLE_SHEET_TAB', 'Reservas'),
    hojaEncuestas: str('GOOGLE_SHEET_TAB_ENCUESTAS', 'Encuestas'),
    credenciales: str('GOOGLE_SERVICE_ACCOUNT_JSON', '')
  },
  reservaNumeroInicial: num('RESERVA_NUMERO_INICIAL', 1000),
  encuestaNumeroInicial: num('ENCUESTA_NUMERO_INICIAL', 1),
  zonaHoraria: str('ZONA_HORARIA', 'America/Bogota'),

  publico: {
    areaProtegida: str('AREA_PROTEGIDA', 'PNN Chingaza'),
    modoReserva: str('MODO_RESERVA', 'pago_simulado') === 'solicitud' ? 'solicitud' : 'pago_simulado',
    pedirDatosResponsable: bool('PEDIR_DATOS_RESPONSABLE', true),
    mostrarAvisoEjemplo: bool('MOSTRAR_AVISO_EJEMPLO', true),
    encuestaPrefijo: str('ENCUESTA_PREFIJO', 'ENC-S5-'),
    fechas,
    fechaPorDefecto,
    tarifas: {
      categorias: [
        { id: 'jovenes', label: 'Niños y jóvenes', desc: 'De 5 a 25 años · nacionales, residentes o miembros de la CAN', tarifa: num('TARIFA_JOVENES', 24500) },
        { id: 'adultos', label: 'Adultos', desc: 'De 25 a 62 años · nacionales, residentes o miembros de la CAN', tarifa: num('TARIFA_ADULTOS', 29000) },
        { id: 'extranjeros', label: 'Extranjeros', desc: 'Visitantes extranjeros de cualquier edad', tarifa: num('TARIFA_EXTRANJEROS', 78500) },
        { id: 'exentos', label: 'Exentos', desc: 'Menores de 5 años o mayores de 62. Presenta cédula o soporte en la inducción', tarifa: num('TARIFA_EXENTOS', 0) }
      ],
      vehiculos: [
        { id: 'ninguno', label: 'Sin vehículo', tarifa: 0 },
        { id: 'automovil', label: 'Automóvil', tarifa: num('TARIFA_AUTOMOVIL', 21000) },
        { id: 'van', label: 'Van o colectivo', tarifa: num('TARIFA_VAN', 54000) },
        { id: 'bus', label: 'Bus', tarifa: num('TARIFA_BUS', 113000) }
      ],
      guianza: num('TARIFA_GUIANZA', 120000),
      guianzaPorGuia: bool('GUIANZA_POR_GUIA', true),
      polizaPorPersona: num('POLIZA_POR_PERSONA', 8000),
      recargoPct,
      maxPorGuia: Math.max(1, num('MAX_PERSONAS_POR_GUIA', 10)),
      compartida: {
        tarifaPersona: num('SALIDA_COMPARTIDA_TARIFA_PERSONA', 20000),
        minPersonas: Math.max(2, num('SALIDA_COMPARTIDA_MIN_PERSONAS', 6)),
        maxGrupo: Math.max(1, num('SALIDA_COMPARTIDA_MAX_GRUPO', 4)),
        plazoHoras: num('SALIDA_COMPARTIDA_PLAZO_HORAS', 72)
      }
    },
    maxPorCategoria: num('MAX_PERSONAS_POR_CATEGORIA', 40),
    guiaAvisoHoras: num('GUIA_AVISO_HORAS', 24),
    horarios: {
      pasadia: str('HORARIO_INGRESO_PASADIA', '7:00 a. m. a 11:00 a. m.'),
      camping: str('HORARIO_INGRESO_CAMPING', 'hasta 11:30 a. m.'),
      salida: str('HORARIO_SALIDA', '4:00 p. m.')
    },
    contacto: {
      celular: str('CONTACTO_CELULAR', '316 535 6228'),
      correo: str('CONTACTO_CORREO', 'reservas.chingaza@parquesnacionales.gov.co')
    },
    reglasGenerales: catalogo.reglasGenerales,
    notaVehiculosGeneral: catalogo.notaVehiculosGeneral,
    rutas: catalogo.rutas,
    criterios: catalogo.criterios || [],
    poliza: catalogo.poliza || null,
    repartoGuianza,
    guias,
    experiencias: catalogo.experiencias
  }
};

module.exports = config;
