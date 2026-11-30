(function (global) {
  'use strict';

  let configuracion = null;
  let carga = null;
  const volumen = 0.4;
  const duracionFundido = 1500;
  const pistas = new Map();
  let mundoSolicitado = null;
  let habilitado = false;
  let activa = null;

  function iniciar() {
    if (!carga) {
      carga = global.BitacoraXPData.obtenerConfiguracionAudio().then(datos => {
        configuracion = datos;
      }).catch(error => {
        carga = null;
        throw error;
      });
    }
    return carga;
  }

  function obtenerPista(mundo) {
    if (!configuracion || !Object.prototype.hasOwnProperty.call(configuracion.pistas, mundo)) return null;
    return configuracion.pistas[mundo];
  }

  function obtenerEfecto() {
    return configuracion?.interaccion ?? null;
  }

  function estaPreparado() {
    return configuracion !== null;
  }

  function liberar(pista) {
    if (pistas.get(pista.url) !== pista) return;
    pistas.delete(pista.url);
    pista.sonido.off();
    pista.sonido.unload();
  }

  function fundir(pista, hasta) {
    const sonido = pista.sonido;
    const desde = sonido.volume();
    if (pista.finSalida) {
      sonido.off('fade', pista.finSalida);
      pista.finSalida = null;
    }
    // Cancelar primero el fundido anterior, conservando su volumen intermedio.
    sonido.volume(desde);
    if (desde === hasta) {
      sonido.volume(hasta);
      if (hasta === 0) liberar(pista);
      return;
    }
    sonido.fade(desde, hasta, duracionFundido);
    if (hasta === 0) {
      const alTerminar = () => {
        if (pista.finSalida === alTerminar && activa !== pista) liberar(pista);
      };
      pista.finSalida = alTerminar;
      sonido.once('fade', alTerminar);
    }
  }

  function hacerTransicion(siguiente) {
    if (activa === siguiente) return;
    for (const pista of pistas.values()) {
      if (pista.finSalida && pista !== siguiente) liberar(pista);
    }
    const anterior = activa;
    activa = siguiente;
    if (siguiente) fundir(siguiente, volumen);
    if (anterior) fundir(anterior, 0);
  }

  function preparar(url) {
    const sonido = new global.Howl({
      src: [url], html5: true, loop: true, autoplay: false, preload: false, volume: volumen,
    });
    const pista = { url, sonido, arrancando: false, finSalida: null };
    pistas.set(url, pista);
    sonido.once('load', () => {
      if (pistas.get(url) === pista && url === obtenerPista(mundoSolicitado)) sincronizar();
    });
    sonido.on('play', () => {
      if (!pista.arrancando || pistas.get(url) !== pista) return;
      pista.arrancando = false;
      if (habilitado && url === obtenerPista(mundoSolicitado)) hacerTransicion(pista);
      else liberar(pista);
    });
    sonido.on('loaderror', () => {
      if (pistas.get(url) !== pista) return;
      if (activa === pista) activa = null;
      liberar(pista);
      if (url === obtenerPista(mundoSolicitado)) hacerTransicion(null);
    });
    sonido.on('playerror', () => {
      if (pistas.get(url) !== pista) return;
      if (activa === pista) activa = null;
      pista.arrancando = false;
      if (url !== obtenerPista(mundoSolicitado)) {
        liberar(pista);
        return;
      }
      // Conservar el audio cargado para reintentar desde el próximo gesto del HUD.
      habilitado = false;
      activa = null;
      for (const otra of pistas.values()) {
        if (otra !== pista && !otra.arrancando) liberar(otra);
      }
    });
    sonido.load();
  }

  function sincronizar() {
    const url = obtenerPista(mundoSolicitado);
    for (const pista of pistas.values()) {
      if (pista.url !== url && pista !== activa && !pista.finSalida && !pista.arrancando) liberar(pista);
    }
    if (!url) return hacerTransicion(null);
    const pista = pistas.get(url);
    if (!pista) return preparar(url);
    if (!habilitado || pista === activa || pista.arrancando || pista.sonido.state() !== 'loaded') return;
    if (pista.finSalida) return hacerTransicion(pista);
    pista.arrancando = true;
    pista.sonido.volume(0);
    pista.sonido.play();
  }

  function actualizarMusica() {
    if (typeof global.Howl !== 'function') return;
    if (configuracion) return sincronizar();
    // Leer el mundo vigente al resolver REST, aunque Phaser ya haya cambiado de mapa.
    return iniciar().then(sincronizar, error => console.warn('[Bitácora XP] Audio:', error.message));
  }

  function cambiarMundo(mundo) {
    mundoSolicitado = mundo;
    actualizarMusica();
  }

  function activar() {
    habilitado = true;
    actualizarMusica();
  }

  global.BitacoraXPAudio = Object.freeze({
    iniciar, obtenerPista, obtenerEfecto, estaPreparado, cambiarMundo, activar,
  });
})(window);
