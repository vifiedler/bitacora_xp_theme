/**
 * BitacoraXPAudio recibe de BitacoraXPData las URL del mundo y del efecto de interacción.
 * Phaser llama a cambiarMundo, los lectores llaman a interaccion y el HUD consulta o cambia
 * volumen y silencio. Las instancias Howl, los reintentos y los fundidos pertenecen al módulo.
 */
(function (global) {
  'use strict';

  let configuracion = null;
  let carga = null;
  const clavePreferencias = 'bitacora_xp_audio_v1';
  let nivel = 0.30;
  let silenciado = false;
  const duracionFundido = 1500;
  const pistas = new Map();
  let mundoSolicitado = null;
  let habilitado = true;
  let activa = null;
  let escuchandoGestos = false;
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

  /**
   * Conserva el nivel maestro incluso en silencio y avisa al HUD después de aplicar el cambio en memoria.
   */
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

  /**
   * Comparte la carga de configuración entre llamadas. Un rechazo libera la promesa para el próximo intento.
   * @returns {Promise<void>} Se resuelve al guardar las URL de WordPress.
   */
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

  /**
   * Reutiliza un efecto Web Audio al 75 % del nivel maestro. Descarta el gesto si el recurso o el contexto
   * todavía no están listos y detiene el efecto anterior antes de repetirlo.
   */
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
    const pista = pistas.get(obtenerPista(mundoSolicitado));
    if (!pista) return;
    if (pista.estado === 'solicitada') pista.reintentoPendiente = true;
    else reproducir(pista);
  }

  function alGesto(evento) {
    if (!evento.isTrusted || evento.repeat) return;
    reintentar();
  }

  /**
   * Mantiene una sola suscripción por gesto mientras se espera el inicio de la pista vigente.
   * El gesto puede llegar antes de que Howler confirme o rechace la solicitud de reproducción.
   */
  function escucharGestos(escuchar) {
    if (escuchandoGestos === escuchar) return;
    escuchandoGestos = escuchar;
    for (const gesto of gestos) {
      if (escuchar) global.addEventListener(gesto, alGesto, { capture: true, passive: true });
      else global.removeEventListener(gesto, alGesto, true);
    }
  }

  function liberar(pista) {
    if (pistas.get(pista.url) !== pista) return;
    pistas.delete(pista.url);
    pista.sonido.off();
    pista.sonido.unload();
  }

  /**
   * Howler interpola el volumen local durante 1500 ms. El nivel maestro del HUD se aplica por separado.
   * El callback de salida comprueba que la pista siga saliendo antes de descargarla.
   */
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

  /**
   * Carga solo la pista solicitada. load permite pedir play y unlock permite reintentarlo.
   * play confirma la pista vigente. playerror conserva la voz para otro gesto y loaderror libera el recurso.
   */
  function preparar(url) {
    escucharGestos(true);
    const sonido = new global.Howl({
      src: [url], html5: true, loop: true, autoplay: false, preload: false, volume: activa ? 0 : 1,
    });
    const pista = { url, sonido, estado: 'cargando', id: null, finSalida: null, reintentoPendiente: false };
    pistas.set(url, pista);
    sonido.once('load', () => {
      if (pistas.get(url) !== pista || url !== obtenerPista(mundoSolicitado)) return;
      pista.estado = 'preparada';
      reproducir(pista);
    });
    sonido.once('unlock', () => {
      if (pistas.get(url) === pista && url === obtenerPista(mundoSolicitado)) reintentar();
    });
    sonido.on('play', id => {
      if (pistas.get(url) !== pista || id !== pista.id || !sonido.playing(id)) return;
      // Un loop HTML5 también emite play, incluso durante su fundido de salida.
      if (pista.estado === 'reproduciendo') return;
      if (url !== obtenerPista(mundoSolicitado)) return liberar(pista);
      pista.estado = 'reproduciendo';
      escucharGestos(false);
      hacerTransicion(pista);
      prepararEfecto();
    });
    sonido.on('loaderror', (id, motivo) => {
      if (pistas.get(url) !== pista) return;
      console.warn('[Bitácora XP] Error al cargar la música:', url, motivo);
      if (activa === pista) activa = null;
      liberar(pista);
      if (url === obtenerPista(mundoSolicitado)) {
        escucharGestos(false);
        hacerTransicion(null);
      }
    });
    sonido.on('playerror', (id, motivo) => {
      if (id !== pista.id || pistas.get(url) !== pista) return;
      if (pista.estado === 'reproduciendo' && sonido.playing(id)) return;
      if (url !== obtenerPista(mundoSolicitado)) return liberar(pista);
      if (activa === pista) activa = null;
      if (pista.estado !== 'bloqueada') console.warn('[Bitácora XP] Error al reproducir la música:', url, motivo);
      pista.estado = 'bloqueada';
      escucharGestos(true);
      // Un gesto puede llegar antes de que Howler comunique el rechazo de play().
      if (pista.reintentoPendiente) reproducir(pista);
    });
    sonido.load();
  }

  function reproducir(pista) {
    if (!habilitado || (pista.estado !== 'preparada' && pista.estado !== 'bloqueada')) return;
    if (pista.id !== null && pista.sonido.playing(pista.id)) return;
    pista.reintentoPendiente = false;
    pista.estado = 'solicitada';
    // Reintentar la misma voz HTML5 evita crear otra reproducción del mismo archivo.
    pista.id = pista.id === null ? pista.sonido.play() : pista.sonido.play(pista.id);
    if (pista.id == null) {
      pista.id = null;
      pista.estado = 'bloqueada';
      console.warn('[Bitácora XP] Howler no pudo iniciar la música:', pista.url);
    }
  }

  function sincronizar() {
    const url = obtenerPista(mundoSolicitado);
    for (const pista of pistas.values()) {
      if (pista.url !== url && pista !== activa && !pista.finSalida) liberar(pista);
    }
    if (!url) {
      escucharGestos(false);
      if (mundoSolicitado) console.warn('[Bitácora XP] Falta la URL de música para el mundo:', mundoSolicitado);
      return hacerTransicion(null);
    }
    const pista = pistas.get(url);
    if (!pista) return preparar(url);
    if (pista === activa || pista.finSalida) {
      escucharGestos(false);
      return hacerTransicion(pista);
    }
    reproducir(pista);
  }

  function actualizarMusica() {
    if (typeof global.Howl !== 'function') return escucharGestos(false);
    if (configuracion) return sincronizar();
    // Leer el mundo vigente al resolver REST, aunque Phaser ya haya cambiado de mapa.
    return iniciar().then(sincronizar, error => {
      escucharGestos(false);
      console.warn('[Bitácora XP] Error al cargar la configuración REST de audio:', error.message);
    });
  }

  /**
   * @param {string|null} mundo Identificador del último mapa abierto, o null al cerrar la escena.
   * La resolución de REST consulta este valor de nuevo por si el jugador ya cruzó otra salida.
   */
  function cambiarMundo(mundo) {
    mundoSolicitado = mundo;
    escucharGestos(Boolean(mundo) && activa?.url !== obtenerPista(mundo));
    actualizarMusica();
  }

  function activar() {
    habilitado = true;
    actualizarMusica();
  }

  global.BitacoraXPAudio = Object.freeze({
    iniciar, obtenerPista, obtenerEfecto, estaPreparado, cambiarMundo, activar, interaccion,
    volumen, obtenerVolumen: () => nivel, silenciar, estaSilenciado: () => silenciado,
  });
})(window);
