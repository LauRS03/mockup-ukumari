(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function formatoPesos(v) {
    return '$' + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // tarifas: { categorias:[{tarifa}], vehiculos:[{tarifa}], guianza, guianzaPorGuia, polizaPorPersona, recargoPct, maxPorGuia }
  function calcular(tarifas, personas, vehiculoIdx, externo) {
    const totalPersonas = personas.reduce((s, n) => s + n, 0);
    const ingreso = tarifas.categorias.reduce((s, c, i) => s + c.tarifa * (personas[i] || 0), 0);
    const poliza = totalPersonas * tarifas.polizaPorPersona;
    const vehiculo = tarifas.vehiculos[vehiculoIdx].tarifa;
    const guias = Math.max(1, Math.ceil(totalPersonas / tarifas.maxPorGuia));
    const guianza = tarifas.guianza * (tarifas.guianzaPorGuia ? guias : 1);
    const recargo = externo ? Math.round((guianza * tarifas.recargoPct) / 100) : 0;
    return {
      totalPersonas,
      ingreso,
      poliza,
      vehiculo,
      guianza,
      recargo,
      guias,
      total: ingreso + poliza + vehiculo + guianza + recargo
    };
  }

  return { calcular, formatoPesos };
});
