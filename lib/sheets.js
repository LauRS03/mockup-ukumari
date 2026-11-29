const { sheets: sheetsApi, auth: googleAuth } = require('@googleapis/sheets');

const ENCABEZADOS = [
  'Fecha y hora de registro', 'N.º de reserva', 'Fecha de visita', 'Ruta',
  'Jóvenes (5–25)', 'Adultos (25–62)', 'Extranjeros', 'Exentos', 'Total de personas',
  'Vehículo', 'Guía elegido', 'Tipo de guía',
  'Ingreso', 'Póliza', 'Guianza', 'Recargo conservación', 'Total',
  'Vehículo (tarifa)', 'Guías asignados', 'Organización que recibe la guianza', 'Modo',
  'Responsable', 'Documento', 'Correo', 'Teléfono', 'Autorización de datos (Ley 1581)'
];

function leerCredenciales(raw) {
  const texto = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON no es un JSON válido (ni directo ni en base64).');
  }
}

function crearAlmacen({ sheetId, hoja, credenciales }, numeroInicial) {
  if (!sheetId || !credenciales) return crearAlmacenDemo(numeroInicial);

  const cred = leerCredenciales(credenciales);
  const auth = new googleAuth.JWT({
    email: cred.client_email,
    key: cred.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  const api = sheetsApi({ version: 'v4', auth });
  const rango = (r) => `'${hoja.replace(/'/g, "''")}'!${r}`;
  let lista = null;
  let cola = Promise.resolve();

  async function preparar() {
    const meta = await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets.properties.title' });
    const existe = meta.data.sheets.some((s) => s.properties.title === hoja);
    if (!existe) {
      await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ addSheet: { properties: { title: hoja } } }] } });
    }
    const enc = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: rango('A1:A1') });
    if (!enc.data.values || !enc.data.values.length) {
      await api.spreadsheets.values.update({ spreadsheetId: sheetId, range: rango('A1'), valueInputOption: 'RAW', requestBody: { values: [ENCABEZADOS] } });
    }
  }

  async function siguienteNumero() {
    const res = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: rango('B2:B') });
    const nums = (res.data.values || []).map((f) => Number(f[0])).filter(Number.isFinite);
    return nums.length ? Math.max(...nums) + 1 : numeroInicial;
  }

  async function guardarAhora(construirFila) {
    if (!lista) lista = preparar().catch((e) => { lista = null; throw e; });
    await lista;
    const numero = await siguienteNumero();
    await api.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: rango('A1'),
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [construirFila(numero)] }
    });
    return numero;
  }

  return {
    modo: 'google-sheets',
    // Serializa las escrituras de este proceso para no repetir números de reserva.
    guardar(construirFila) {
      const p = cola.then(() => guardarAhora(construirFila));
      cola = p.catch(() => {});
      return p;
    }
  };
}

function crearAlmacenDemo(numeroInicial) {
  let numero = numeroInicial;
  return {
    modo: 'demo',
    async guardar(construirFila) {
      const n = numero++;
      const fila = construirFila(n);
      const privados = new Set(['Responsable', 'Documento', 'Correo', 'Teléfono']);
      console.log('[demo] Reserva no guardada en Google Sheets (faltan variables):');
      console.log(Object.fromEntries(ENCABEZADOS.map((h, i) => [h, privados.has(h) && fila[i] ? '(oculto)' : fila[i]])));
      return n;
    }
  };
}

module.exports = { crearAlmacen, ENCABEZADOS };
