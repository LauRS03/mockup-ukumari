(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function formatoPesos(v) {
    return '$' + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // Una salida compartida solo aplica a grupos pequeños; si el grupo es más grande, la salida es privada.
  function tipoEfectivo(tarifas, totalPersonas, tipo) {
    const c = tarifas.compartida;
    return tipo === 'compartida' && c && totalPersonas <= c.maxGrupo ? 'compartida' : 'privada';
  }

  // tarifas: { categorias:[{tarifa}], vehiculos:[{tarifa}], guianza, guianzaPorGuia, polizaPorPersona, recargoPct, maxPorGuia,
  //            compartida: { tarifaPersona, minPersonas, maxGrupo, plazoHoras } }
  function calcular(tarifas, personas, vehiculoIdx, externo, tipo = 'privada') {
    const totalPersonas = personas.reduce((s, n) => s + n, 0);
    const ingreso = tarifas.categorias.reduce((s, c, i) => s + c.tarifa * (personas[i] || 0), 0);
    const poliza = totalPersonas * tarifas.polizaPorPersona;
    const vehiculo = tarifas.vehiculos[vehiculoIdx].tarifa;
    const salida = tipoEfectivo(tarifas, totalPersonas, tipo);
    const guias = salida === 'compartida' ? 1 : Math.max(1, Math.ceil(totalPersonas / tarifas.maxPorGuia));
    const guianza = salida === 'compartida'
      ? totalPersonas * tarifas.compartida.tarifaPersona
      : tarifas.guianza * (tarifas.guianzaPorGuia ? guias : 1);
    const recargo = externo ? Math.round((guianza * tarifas.recargoPct) / 100) : 0;
    return {
      totalPersonas,
      salida,
      ingreso,
      poliza,
      vehiculo,
      guianza,
      recargo,
      guias,
      total: ingreso + poliza + vehiculo + guianza + recargo
    };
  }

  return { calcular, tipoEfectivo, formatoPesos };
});
