const test = require('node:test');
const assert = require('node:assert');
const E = require('../shared/encuesta');

const base = { nombre: 'Ana Pérez', fecha: '2026-11-29', autorizaDatos: true };
const campo = (id) => E.secciones.B.preguntas.concat(E.secciones.C.preguntas).flatMap((p) => p.campos).find((c) => c.id === id);
const op = (id, i = 0) => campo(id).opciones[i];

function visitanteCompleto() {
  return {
    ...base,
    rol: 'visitante',
    respuestas: {
      b1_mecanismo: op('b1_mecanismo'), b1_facilidad: op('b1_facilidad', 1),
      b2: op('b2', 3),
      b3_etiqueta: op('b3_etiqueta'), b3_accion: op('b3_accion', 2), b3_motivos: [op('b3_motivos')],
      b4_guia: op('b4_guia', 4), b4_calificaciones: op('b4_calificaciones', 3), b4_pago: op('b4_pago', 4),
      b5: op('b5', 3),
      b6a: op('b6a'), b6b: [op('b6b')],
      b7_claridad: op('b7_claridad'), b7_precio: op('b7_precio', 1),
      b8_esperaba: op('b8_esperaba', 1), b8_ganas: op('b8_ganas'),
      b9_nivel: op('b9_nivel', 3), b9_fuentes: [op('b9_fuentes', 1)],
      b10_usaria: op('b10_usaria'), b10_recomienda: op('b10_recomienda', 9),
      b11: 'Nada'
    }
  };
}

test('una encuesta de visitante completa es válida y llena solo la sección B', () => {
  const b = visitanteCompleto();
  assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
  const fila = E.fila(b, { registro: 'r', id: 'ENC-S5-0001' });
  const enc = E.encabezados();
  assert.strictEqual(fila.length, enc.length);
  assert.strictEqual(fila[enc.indexOf('Sección respondida')], 'Sección B');
  assert.strictEqual(fila[enc.indexOf('B10b Recomendación (0 a 10)')], '9');
  assert.strictEqual(fila[enc.indexOf('C12 La rotación reparte de forma justa')], '');
});

test('ya no existe la pregunta del recargo del 20 %', () => {
  const textos = JSON.stringify(E.secciones);
  assert.ok(!/recargo/i.test(textos));
  assert.ok(!E.encabezados().some((h) => /recargo/i.test(h)));
});

test('la pregunta 4 califica por separado guía local, calificaciones y pago directo', () => {
  const p4 = E.secciones.B.preguntas.find((p) => p.n === 4);
  assert.deepStrictEqual(p4.campos.map((c) => c.id), ['b4_guia', 'b4_calificaciones', 'b4_pago']);
  const b = visitanteCompleto();
  delete b.respuestas.b4_calificaciones;
  assert.ok(E.validar(b, '2026-11-29').some((e) => e.startsWith('Pregunta 4')));
});

test('incluye desglose del precio, expectativa del oso, confianza e intención de uso', () => {
  const ids = E.secciones.B.preguntas.flatMap((p) => p.campos.map((c) => c.id));
  for (const id of ['b7_claridad', 'b7_precio', 'b8_esperaba', 'b8_ganas', 'b9_nivel', 'b9_fuentes', 'b10_usaria', 'b10_recomienda']) {
    assert.ok(ids.includes(id), id);
  }
});

test('guía y funcionario responden la sección C', () => {
  for (const rol of ['guia', 'funcionario']) {
    const b = { ...base, rol, respuestas: { c12: op('c12'), c13: op('c13') } };
    assert.deepStrictEqual(E.validar(b, '2026-11-29'), []);
    assert.strictEqual(E.fila(b, { registro: 'r', id: 'x' })[6], 'Sección C');
  }
});

test('"Otro" exige escribir cuál', () => {
  const b = visitanteCompleto();
  b.respuestas.b9_fuentes = [E.OTRO];
  assert.ok(E.validar(b, '2026-11-29').some((e) => e.includes('otra opción')));
  b.respuestas.b9_fuentes_otro = 'La página se ve profesional';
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
