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

test('5 adultos, sin vehículo, guía externo = $329.000', () => {
  const c = calcular(T, [0, 5, 0, 0], 0, true);
  assert.strictEqual(c.recargo, 24000);
  assert.strictEqual(c.total, 329000);
});

test('grupos de más de 10 personas usan varios guías', () => {
  assert.strictEqual(calcular(T, [0, 11, 0, 0], 0, false).guias, 2);
  assert.strictEqual(calcular(T, [0, 10, 0, 0], 0, false).guias, 1);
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
