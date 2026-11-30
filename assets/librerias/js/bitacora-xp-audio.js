(function (global) {
  'use strict';

  let configuracion = null;
  let carga = null;
  const clavePreferencias = 'bitacora_xp_audio_v1';
  let nivel = 0.01;
  let silenciado = false;
  const duracionFundido = 1500;
  const pistas = new Map();
  let mundoSolicitado = null;
  let habilitado = true;
  let activa = null;
  let pistaBloqueada = null;
  let efecto = null;
  let reanudandoContexto = null;
  const gestos = ['pointerdown', 'touchend', 'keydown'];

  try {
    const preferencias = JSON.parse(global.localStorage.getItem(clavePreferencias));
    if (Number.isFinite(preferencias?.volumen) && preferencias.volumen >= 0 && preferencias.volumen <= 1) {
      nivel = preferencias.volumen;
    }
    silenciado = preferencias?.silenciado === true;
  } catch { /* Sin almacenamiento disponible se usan los valores de la sesión. */ }
  global.Howler?.volume(nivel);
  global.Howler?.mute(silenciado);

  function guardarPreferencias() {
    try {
      global.localStorage.setItem(clavePreferencias, JSON.stringify({ volumen: nivel, silenciado }));
    } catch { /* El cambio sigue aplicado en memoria. */ }
    global.dispatchEvent(new Event('bitacora:preferencias-audio'));
  }

  function volumen(valor) {
    if (!Number.isFinite(valor)) return;
    const nuevo = Math.max(0, Math.min(1, valor));
    if (nuevo === nivel) return;
    nivel = nuevo;
    global.Howler?.volume(nivel);
    guardarPreferencias();
  }

  function silenciar(estado) {
    if (typeof estado !== 'boolean' || estado === silenciado) return;
    silenciado = estado;
    global.Howler?.mute(estado);
    // Howler omite actualizar los nodos HTML5 al mover el volumen en silencio.
    if (!estado) global.Howler?.volume(nivel);
    guardarPreferencias();
  }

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

  function prepararEfecto() {
    const url = obtenerEfecto();
    if (efecto || !url || !global.Howler?.usingWebAudio || typeof global.Howl !== 'function') return;
    efecto = new global.Howl({
      src: [url], html5: false, autoplay: false, loop: false, preload: false,
      volume: 0.75,
      onloaderror() { this.unload(); },
    });
    efecto.load();
  }

  function interaccion() {
    const motor = global.Howler;
    if (!habilitado || silenciado || !nivel || !motor || motor.masterGain?.gain.value === 0) return;
    prepararEfecto();
    if (!motor.ctx || !efecto || efecto.state() !== 'loaded') return;
    if (motor.ctx.state !== 'running') {
      // Howler también suspende el contexto por inactividad. Despertarlo no reproduce el gesto anterior.
      if (motor.state === 'suspended' && motor.ctx.state === 'suspended' && !reanudandoContexto) {
        reanudandoContexto = motor.ctx.resume().catch(() => {}).finally(() => { reanudandoContexto = null; });
      }
      return;
    }
    if (motor.state === 'suspending') return;
    if (efecto.playing()) efecto.stop();
    efecto.play();
  }

  function estaPreparado() {
    return configuracion !== null;
  }

  function reintentar() {
    if (pistaBloqueada && pistaBloqueada.url === obtenerPista(mundoSolicitado)) reproducir(pistaBloqueada);
  }

  function alGesto(evento) {
    if (!evento.isTrusted || evento.repeat) return;
    if (evento.target.closest?.('#bitacora-xp-escenario, #bitacora-xp-hud, #bitacora-xp-lectura, #bitacora-xp-orientacion')) reintentar();
  }

  function esperarDesbloqueo(pista) {
    if (pistaBloqueada === pista) return;
    if (pistaBloqueada) {
      pistaBloqueada.sonido.off('unlock', reintentar);
      for (const gesto of gestos) document.removeEventListener(gesto, alGesto, true);
    }
    pistaBloqueada = pista;
    if (pista) {
      pista.sonido.on('unlock', reintentar);
      for (const gesto of gestos) document.addEventListener(gesto, alGesto, { capture: true, passive: true });
    }
  }

  function liberar(pista) {
    if (pistas.get(pista.url) !== pista) return;
    if (pistaBloqueada === pista) esperarDesbloqueo(null);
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
    if (siguiente) fundir(siguiente, 1);
    if (anterior) fundir(anterior, 0);
  }

  function preparar(url) {
    const sonido = new global.Howl({
      src: [url], html5: true, loop: true, autoplay: false, preload: false, volume: 1,
    });
    const pista = { url, sonido, arrancando: false, id: null, finSalida: null };
    pistas.set(url, pista);
    sonido.once('load', () => {
      if (pistas.get(url) === pista && url === obtenerPista(mundoSolicitado)) sincronizar();
    });
    sonido.on('play', id => {
      if (id !== pista.id || !pista.arrancando || pistas.get(url) !== pista) return;
      pista.arrancando = false;
      if (pistaBloqueada === pista) esperarDesbloqueo(null);
      if (habilitado && url === obtenerPista(mundoSolicitado)) {
        hacerTransicion(pista);
        prepararEfecto();
      } else liberar(pista);
    });
    sonido.on('loaderror', () => {
      if (pistas.get(url) !== pista) return;
      if (activa === pista) activa = null;
      liberar(pista);
      if (url === obtenerPista(mundoSolicitado)) hacerTransicion(null);
    });
    sonido.on('playerror', id => {
      if (id !== pista.id || pistas.get(url) !== pista) return;
      if (activa === pista) activa = null;
      pista.arrancando = false;
      if (url !== obtenerPista(mundoSolicitado)) {
        liberar(pista);
        return;
      }
      hacerTransicion(null);
      if (habilitado) esperarDesbloqueo(pista);
    });
    sonido.load();
  }

  function reproducir(pista) {
    if (!habilitado || pista.arrancando) return;
    pista.arrancando = true;
    pista.sonido.volume(0);
    pista.id = pista.sonido.play();
  }

  function sincronizar() {
    const url = obtenerPista(mundoSolicitado);
    for (const pista of pistas.values()) {
      if (pista.url !== url && pista !== activa && !pista.finSalida && !pista.arrancando) liberar(pista);
    }
    if (!url) return hacerTransicion(null);
    const pista = pistas.get(url);
    if (!pista) return preparar(url);
    if (!habilitado || pista === activa || pista === pistaBloqueada || pista.sonido.state() !== 'loaded') return;
    if (pista.finSalida) return hacerTransicion(pista);
    reproducir(pista);
  }

  function actualizarMusica() {
    if (typeof global.Howl !== 'function') return;
    if (configuracion) return sincronizar();
    // Leer el mundo vigente al resolver REST, aunque Phaser ya haya cambiado de mapa.
    return iniciar().then(sincronizar, error => console.warn('[Bitácora XP] Audio:', error.message));
  }

  function cambiarMundo(mundo) {
    mundoSolicitado = mundo;
    if (pistaBloqueada && pistaBloqueada.url !== obtenerPista(mundo)) esperarDesbloqueo(null);
    actualizarMusica();
  }

  function activar() {
    habilitado = true;
    if (pistaBloqueada) reintentar();
    else actualizarMusica();
  }

  global.BitacoraXPAudio = Object.freeze({
    iniciar, obtenerPista, obtenerEfecto, estaPreparado, cambiarMundo, activar, interaccion,
    volumen, obtenerVolumen: () => nivel, silenciar, estaSilenciado: () => silenciado,
  });
})(window);
