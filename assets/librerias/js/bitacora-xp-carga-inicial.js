/**
 * Precarga los catálogos narrativos con BitacoraXPData y BitacoraXPDescubrimientos al entrar en una página jugable.
 * BitacoraXPCargaInicial expone iniciar() y estado. Phaser carga los archivos de Tiled por su cuenta.
 */
(function (global) {
  'use strict';

  let promesa = null;
  let estado = null;

  /**
   * @returns {Promise<Object>} Resultado compartido con hitos, descubrimientos y errores por origen.
   * allSettled permite conservar el catálogo disponible aunque falle el otro servidor.
   */
  function iniciar() {
    if (promesa) return promesa;

    // Las dos solicitudes pueden avanzar en paralelo.
    const cms = global.BitacoraXPData.obtenerTodosHitos();
    const extras = global.BitacoraXPDescubrimientos.obtenerTodos();

    promesa = Promise.allSettled([cms, extras]).then(([resultadoCMS, resultadoExtras]) => {
      estado = {
        hitos: resultadoCMS.status === 'fulfilled' ? resultadoCMS.value : [],
        descubrimientos: resultadoExtras.status === 'fulfilled'
          ? resultadoExtras.value.descubrimientos : [],
        errores: {},
      };

      if (resultadoCMS.status === 'rejected') {
        estado.errores.cms = resultadoCMS.reason;
        console.error('[Bitácora XP] Falló la consulta a WordPress:', resultadoCMS.reason);
      } else {
        console.info(`[Bitácora XP] WordPress: ${estado.hitos.length} entradas recibidas.`);
      }

      if (resultadoExtras.status === 'rejected') {
        estado.errores.externa = resultadoExtras.reason;
        console.error('[Bitácora XP] Falló la consulta a api-bitacora:', resultadoExtras.reason);
      } else {
        console.info(`[Bitácora XP] API externa: ${estado.descubrimientos.length} descubrimientos recibidos.`);
      }

      return estado;
    });

    return promesa;
  }

  global.BitacoraXPCargaInicial = Object.freeze({
    iniciar,
    get estado() { return estado; },
  });

  // PHP encola este archivo al entrar en cualquiera de los mapas.
  iniciar();
})(window);
