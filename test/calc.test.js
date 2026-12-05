const test = require('node:test');
const assert = require('node:assert');
const { calcular, formatoPesos } = require('../shared/calc');
const { publico } = require('../config');

const T = publico.tarifas;

test('5 adultos, sin vehículo, guía local = $305.000', () => {
  const c = calcular(T, [0, 5, 0, 0], 0, false);
  assert.strictEqual(c.total, 305000);
  assert.strictEqual(formatoPesos(c.total), '$305.000');
});

test('sin recargo (0 %), el guía externo cuesta lo mismo que el local', () => {
  const c = calcular({ ...T, recargoPct: 0 }, [0, 5, 0, 0], 0, true);
  assert.strictEqual(c.recargo, 0);
  assert.strictEqual(c.total, 305000);
});

test('si se reactiva el recargo del 20 %, el guía externo suma $24.000', () => {
  const c = calcular({ ...T, recargoPct: 20 }, [0, 5, 0, 0], 0, true);
  assert.strictEqual(c.recargo, 24000);
  assert.strictEqual(c.total, 329000);
});

test('salida compartida: la guianza se cobra por persona', () => {
  const T2 = { ...T, compartida: { tarifaPersona: 20000, minPersonas: 6, maxGrupo: 4, plazoHoras: 72 } };
  const c = calcular(T2, [0, 3, 0, 0], 0, false, 'compartida');
  assert.strictEqual(c.salida, 'compartida');
  assert.strictEqual(c.guianza, 60000);
  assert.strictEqual(c.total, 87000 + 24000 + 60000);
});

test('un grupo más grande que el máximo de la compartida sale como privada', () => {
  const T2 = { ...T, compartida: { tarifaPersona: 20000, minPersonas: 6, maxGrupo: 4, plazoHoras: 72 } };
  const c = calcular(T2, [0, 5, 0, 0], 0, false, 'compartida');
  assert.strictEqual(c.salida, 'privada');
  assert.strictEqual(c.guianza, T.guianza);
});

test('el reparto de la guianza suma 100 %', () => {
  assert.strictEqual(publico.repartoGuianza.reduce((t, r) => t + r.pct, 0), 100);
});

test('hay igual número de guías mujeres y hombres, y los externos no pasan del 20 %', () => {
  const g = publico.guias;
  assert.strictEqual(g.filter((x) => x.genero === 'mujer').length, g.filter((x) => x.genero === 'hombre').length);
  assert.ok(g.filter((x) => x.externo).length / g.length <= 0.2);
});

test('grupos de más de 10 personas usan varios guías', () => {
  assert.strictEqual(calcular(T, [0, 11, 0, 0], 0, false).guias, 2);
  assert.strictEqual(calcular(T, [0, 10, 0, 0], 0, false).guias, 1);
});

test('la guianza es por guía: desde la persona 11 se cobra un guía adicional', () => {
  const T2 = { ...T, guianza: 120000, guianzaPorGuia: true, maxPorGuia: 10 };
  assert.strictEqual(calcular(T2, [0, 10, 0, 0], 0, false).guianza, 120000);
  assert.strictEqual(calcular(T2, [0, 11, 0, 0], 0, false).guianza, 240000);
  assert.strictEqual(calcular(T2, [0, 21, 0, 0], 0, false).guianza, 360000);
});

test('vehículo y exentos', () => {
  const c = calcular(T, [1, 1, 1, 1], 1, false);
  assert.strictEqual(c.ingreso, 24500 + 29000 + 78500);
  assert.strictEqual(c.vehiculo, 21000);
  assert.strictEqual(c.poliza, 4 * 8000);
});

test('la rotación pone primero a los locales con menos servicios', () => {
  const g = publico.guias;
  const primerExterno = g.findIndex((x) => x.externo);
  assert.ok(g.slice(primerExterno).every((x) => x.externo));
  const locales = g.slice(0, primerExterno);
  assert.deepStrictEqual(locales.map((x) => x.servicios), [...locales.map((x) => x.servicios)].sort((a, b) => a - b));
});

test('cada ruta tiene más de 15 guías y los externos no pasan del 20 %', () => {
  for (const r of publico.rutas) {
    const lista = publico.guias.filter((g) => g.rutas.includes(r.id));
    assert.ok(lista.length > 15, `${r.id}: ${lista.length} guías`);
    assert.ok(lista.filter((g) => g.externo).length / lista.length <= 0.2, `${r.id}: demasiados externos`);
  }
  assert.ok(publico.guias.every((g) => g.rutas.length > 0));
});
