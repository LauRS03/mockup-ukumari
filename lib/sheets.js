const { sheets: sheetsApi, auth: googleAuth } = require('@googleapis/sheets');

function leerCredenciales(raw) {
  const texto = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON no es un JSON válido (ni directo ni en base64).');
  }
}

// Devuelve null si faltan variables: los almacenes trabajan entonces en modo demo.
function crearConexion({ sheetId, credenciales }) {
  if (!sheetId || !credenciales) return null;
  const cred = leerCredenciales(credenciales);
  const auth = new googleAuth.JWT({
    email: cred.client_email,
    key: cred.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  return { api: sheetsApi({ version: 'v4', auth }), sheetId };
}

// Una pestaña de la hoja: crea la pestaña y los encabezados si faltan, y agrega filas numeradas.
// El número sale de la columna B (último número al final del texto + 1).
function crearAlmacen(conexion, { hoja, encabezados, numeroInicial, formato = (n) => n, privados = [], etiqueta = 'Registro' }) {
  if (!conexion) return crearAlmacenDemo({ encabezados, numeroInicial, formato, privados, etiqueta });

  const { api, sheetId } = conexion;
  const rango = (r) => `'${hoja.replace(/'/g, "''")}'!${r}`;
  let lista = null;
  let cola = Promise.resolve();

  async function preparar() {
    const meta = await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets.properties.title' });
    const existe = meta.data.sheets.some((s) => s.properties.title === hoja);
    if (!existe) {
      await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ addSheet: { properties: { title: hoja } } }] } });
    }
    const enc = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: rango('1:1') });
    const actuales = (enc.data.values && enc.data.values[0]) || [];
    // Escribe los encabezados si la pestaña está vacía o si el código agregó columnas nuevas al final.
    const esPrefijo = actuales.every((h, i) => i >= encabezados.length || h === encabezados[i]);
    if (!actuales.length || (esPrefijo && actuales.length < encabezados.length)) {
      await api.spreadsheets.values.update({ spreadsheetId: sheetId, range: rango('A1'), valueInputOption: 'RAW', requestBody: { values: [encabezados] } });
    } else if (!esPrefijo) {
      console.warn(`Aviso: los encabezados de la pestaña "${hoja}" no coinciden con los del código; las filas nuevas podrían quedar corridas.`);
    }
  }

  async function siguienteNumero() {
    const res = await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: rango('B2:B') });
    const nums = (res.data.values || [])
      .map((f) => { const m = String(f[0]).match(/(\d+)\s*$/); return m ? Number(m[1]) : NaN; })
      .filter(Number.isFinite);
    return nums.length ? Math.max(...nums) + 1 : numeroInicial;
  }

  async function guardarAhora(construirFila) {
    if (!lista) lista = preparar().catch((e) => { lista = null; throw e; });
    await lista;
    const id = formato(await siguienteNumero());
    await api.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: rango('A1'),
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [construirFila(id)] }
    });
    return id;
  }

  return {
    modo: 'google-sheets',
    // Serializa las escrituras de este proceso para no repetir números.
    guardar(construirFila) {
      const p = cola.then(() => guardarAhora(construirFila));
      cola = p.catch(() => {});
      return p;
    }
  };
}

function crearAlmacenDemo({ encabezados, numeroInicial, formato, privados, etiqueta }) {
  let numero = numeroInicial;
  const ocultos = new Set(privados);
  return {
    modo: 'demo',
    async guardar(construirFila) {
      const id = formato(numero++);
      const fila = construirFila(id);
      console.log(`[demo] ${etiqueta}: no se guardó en Google Sheets (faltan variables).`);
      console.log(Object.fromEntries(encabezados.map((h, i) => [h, ocultos.has(h) && fila[i] ? '(oculto)' : fila[i]])));
      return id;
    }
  };
}

module.exports = { crearConexion, crearAlmacen };
