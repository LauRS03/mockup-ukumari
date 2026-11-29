const test = require('node:test');
const assert = require('node:assert');
const E = require('../shared/encuesta');

const base = { nombre: 'Ana Pérez', fecha: '2026-11-29', autorizaDatos: true };
const op = (sec, n, i = 0) => E.secciones[sec].preguntas.find((p) => p.n === n).campos.map((c) => c.opciones && c.opciones[i]);

function visitanteCompleto() {
  return {
    ...base,
    rol: 'visitante',
    respuestas: {
      b1_mecanismo: op('B', 1)[0], b1_facilidad: op('B', 1)[1],
      b2: op('B', 2)[0],
      b3_etiqueta: op('B', 3)[0], b3_accion: op('B', 3)[1], b3_motivos: [op('B', 3)[2]],
      b4: op('B', 4)[0], b5: op('B', 5)[0],
      b6a: op('B', '6a', 0)[0], b6c: [op('B', '6c')[0]],
      b7: 'Nada'
    }
  };
}

test('6b (recargo) solo se pregunta a quien elige guía externo o le es indiferente', () => {
  const enc = E.encabezados();
  const col = enc.indexOf('B6b Disposición a pagar el recargo del 20 %');
  const [local, externo, indiferente, depende] = E.secciones.B.preguntas.find((p) => p.n === '6a').campos[0].opciones;

  for (const eleccion of [local, depende]) {
    const b = visitanteCompleto();
    b.respuestas.b6a = eleccion;
    b.respuestas.b6b = 'Sí';
    assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
    assert.strictEqual(E.fila(b, { registro: 'r', id: 'x' })[col], '', 'no guarda 6b si no aplica');
  }
  for (const eleccion of [externo, indiferente]) {
    const b = visitanteCompleto();
    b.respuestas.b6a = eleccion;
    assert.ok(E.validar(b, '2026-11-29').some((e) => e.startsWith('Pregunta 6b')));
    b.respuestas.b6b = 'No sé';
    assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
    assert.strictEqual(E.fila(b, { registro: 'r', id: 'x' })[col], 'No sé');
  }
});

test('6c (motivo) acepta varias opciones y "Otro" con texto', () => {
  const b = visitanteCompleto();
  b.respuestas.b6c = [];
  assert.ok(E.validar(b, '2026-11-29').some((e) => e.startsWith('Pregunta 6c')));
  b.respuestas.b6c = ['Costo', E.OTRO];
  b.respuestas.b6c_otro = 'Me lo recomendaron';
  assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
  const enc = E.encabezados();
  const fila = E.fila(b, { registro: 'r', id: 'x' });
  assert.strictEqual(fila[enc.indexOf('B6c Motivo de la elección de guía')], 'Costo; Otro');
  assert.strictEqual(fila[enc.indexOf('B6c Motivo de la elección de guía (otro)')], 'Me lo recomendaron');
});

test('una encuesta de visitante completa es válida y llena solo la sección B', () => {
  const b = visitanteCompleto();
  assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
  const fila = E.fila(b, { registro: 'r', id: 'ENC-S5-0001' });
  const enc = E.encabezados();
  assert.strictEqual(fila.length, enc.length);
  assert.strictEqual(fila[enc.indexOf('Sección respondida')], 'Sección B');
  assert.strictEqual(fila[enc.indexOf('C8 Rotación de turnos y certificación')], '');
});

test('guía y funcionario responden la sección C', () => {
  for (const rol of ['guia', 'funcionario']) {
    const b = { ...base, rol, respuestas: { c8: op('C', 8)[0], c9: op('C', 9)[0] } };
    assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
    assert.strictEqual(E.fila(b, { registro: 'r', id: 'x' })[6], 'Sección C');
  }
});

test('"Otro" exige escribir cuál', () => {
  const b = visitanteCompleto();
  b.respuestas.b1_mecanismo = E.OTRO;
  assert.ok(E.validar(b, '2026-11-29').some((e) => e.includes('otra opción')));
  b.respuestas.b1_mecanismo_otro = 'Amigos';
  assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
});

test('rechaza opciones inventadas, fechas futuras y falta de autorización', () => {
  const b = visitanteCompleto();
  b.respuestas.b2 = 'inventada';
  b.fecha = '2030-01-01';
  b.autorizaDatos = false;
  const e = E.validar(b, '2026-11-29');
  assert.ok(e.some((x) => x.startsWith('Pregunta 2')));
  assert.ok(e.some((x) => x.includes('futura')));
  assert.ok(e.some((x) => x.includes('datos personales')));
});
