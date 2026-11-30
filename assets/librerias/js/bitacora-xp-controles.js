/**
 * Conecta el HUD renderizado desde los campos SCF con los controles HTML nativos. Se inicia al encontrar su botón.
 * BitacoraXPAudio proporciona las preferencias y BitacoraXPLectura abre el diario. El modo de entrada se comunica
 * a Phaser y al lector mediante data-entrada. Todas las funciones de este archivo son privadas.
 */
(() => {
  const boton = document.getElementById('bitacora-xp-alternar-controles');
  if (!boton) return;
  const audio = document.getElementById('bitacora-xp-alternar-audio');
  const sonido = window.BitacoraXPAudio;
  const deslizador = document.getElementById('bitacora-xp-volumen');
  const porcentaje = document.querySelector('output[for="bitacora-xp-volumen"]');
  const silencio = document.getElementById('bitacora-xp-silencio');
  const accionSilencio = silencio.querySelector('span');
  const etiquetaSilenciar = accionSilencio.textContent;
  /**
   * Refleja el estado maestro del módulo de audio en el slider, el porcentaje y el botón. También atiende cambios posteriores al montaje.
   */
  function mostrarPreferenciasAudio() {
    const valor = Math.round(sonido.obtenerVolumen() * 100);
    const silenciado = sonido.estaSilenciado();
    deslizador.value = valor;
    porcentaje.value = valor + ' %';
    deslizador.setAttribute('aria-valuetext', porcentaje.value);
    silencio.setAttribute('aria-pressed', String(silenciado));
    accionSilencio.textContent = silenciado ? silencio.dataset.reactivar : etiquetaSilenciar;
    const icono = silenciado ? 'bi-volume-mute-fill' : (valor === 0 ? 'bi-volume-off-fill' : 'bi-volume-up-fill');
    audio.querySelector('i').className = 'bi ' + icono;
    silencio.querySelector('i').className = 'bi ' + icono;
  }
  deslizador.addEventListener('input', () => sonido.volumen(deslizador.valueAsNumber / 100));
  silencio.addEventListener('click', () => sonido.silenciar(!sonido.estaSilenciado()));
  window.addEventListener('bitacora:preferencias-audio', mostrarPreferenciasAudio);
  mostrarPreferenciasAudio();
  const ocultar = boton.textContent;
  const nombreOcultar = boton.getAttribute('aria-label');
  const hud = document.getElementById('bitacora-xp-hud');
  const lectura = document.getElementById('bitacora-xp-lectura');
  const alternarMandos = document.getElementById('bitacora-xp-alternar-mandos');
  const claveMandos = 'bitacora_xp_mandos_tactiles';
  let preferencia;
  try {
    const guardada = localStorage.getItem(claveMandos);
    if (guardada === 'teclado' || guardada === 'tactil') preferencia = guardada;
  } catch { /* La selección seguirá disponible en memoria. */ }
  const instrucciones = hud.querySelectorAll('[data-instrucciones]');
  // En híbridos, el puntero principal decide qué instrucciones mostrar.
  const tactil = window.matchMedia('(pointer: coarse), (pointer: none) and (any-pointer: coarse)');
  const punteroGrueso = window.matchMedia('(any-pointer: coarse)');
  const vertical = window.matchMedia('(orientation: portrait)');
  const telefono = window.matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (orientation: landscape) and (max-height: 540px)');
  const orientacion = document.getElementById('bitacora-xp-orientacion');
  const pantallaCompleta = orientacion.querySelector('button');
  const raiz = document.documentElement;
  const admitePantallaCompleta = document.fullscreenEnabled && typeof raiz.requestFullscreen === 'function';
  const admiteBloqueo = typeof screen.orientation?.lock === 'function';
  pantallaCompleta.addEventListener('click', async () => {
    pantallaCompleta.disabled = true;
    try {
      if (admitePantallaCompleta && !document.fullscreenElement) await raiz.requestFullscreen();
      if (admiteBloqueo) await screen.orientation.lock('landscape');
    } catch {
      // El giro manual sigue disponible aunque el navegador rechace la solicitud.
    } finally {
      pantallaCompleta.disabled = false;
    }
  });
  /**
   * En teléfono vertical abre el aviso nativo. Al girar, reubica el mismo botón de pantalla completa y recupera el foco cuando corresponde.
   */
  function ajustarOrientacion() {
    const pedirGiro = telefono.matches && vertical.matches;
    const destino = pedirGiro ? orientacion : document.getElementById('bitacora-xp-controles');
    if (pantallaCompleta.parentElement !== destino) destino.append(pantallaCompleta);
    const ofrecerPantalla = admitePantallaCompleta && !document.fullscreenElement;
    pantallaCompleta.textContent = ofrecerPantalla ? 'Pantalla completa' : 'Usar orientación horizontal';
    pantallaCompleta.hidden = !telefono.matches || !(ofrecerPantalla || (pedirGiro && admiteBloqueo));
    if (pedirGiro) {
      if (!orientacion.open) {
        orientacion.dispatchEvent(new Event('bitacora:pedir-giro'));
        orientacion.showModal();
      }
    } else if (orientacion.open) {
      orientacion.close();
      if (!lectura.open && document.activeElement === document.body) {
        document.getElementById('bitacora-xp-escenario').focus({ preventScroll: true });
      }
    }
  }
  orientacion.addEventListener('cancel', evento => evento.preventDefault());
  telefono.addEventListener('change', ajustarOrientacion);
  vertical.addEventListener('change', ajustarOrientacion);
  document.addEventListener('fullscreenchange', ajustarOrientacion);
  ajustarOrientacion();
  /**
   * La preferencia guardada de mandos prevalece sobre el puntero detectado. HUD y lector reciben el mismo modo.
   */
  function actualizarEntrada() {
    const modo = preferencia || (tactil.matches ? 'tactil' : 'teclado');
    hud.dataset.entrada = modo;
    lectura.dataset.entrada = modo;
    alternarMandos.hidden = !(navigator.maxTouchPoints || punteroGrueso.matches || preferencia);
    alternarMandos.setAttribute('aria-pressed', String(modo === 'tactil'));
    for (const grupo of instrucciones) grupo.hidden = grupo.dataset.instrucciones !== modo;
    for (const accion of lectura.querySelectorAll('[data-atajo]')) {
      if (modo === 'tactil') accion.removeAttribute('title');
      else accion.title = accion.dataset.atajo;
    }
  }
  alternarMandos.addEventListener('click', evento => {
    preferencia = hud.dataset.entrada === 'tactil' ? 'teclado' : 'tactil';
    try { localStorage.setItem(claveMandos, preferencia); } catch { /* Uso en memoria. */ }
    actualizarEntrada();
    if (evento.detail) document.getElementById('bitacora-xp-escenario').focus({ preventScroll: true });
  });
  actualizarEntrada();
  tactil.addEventListener('change', actualizarEntrada);
  punteroGrueso.addEventListener('change', actualizarEntrada);
  function mostrar(control, visible) {
    document.getElementById(control.getAttribute('aria-controls')).classList.toggle('d-none', !visible);
    control.setAttribute('aria-expanded', String(visible));
    if (control === boton) {
      boton.textContent = visible ? ocultar : 'Mostrar controles';
      boton.setAttribute('aria-label', visible ? nombreOcultar : 'Mostrar controles');
    }
  }
  let estrecho;
  const observarCanvas = new ResizeObserver(([entrada]) => {
    const ancho = entrada.contentRect.width;
    if (!ancho || estrecho === (ancho <= 720)) return;
    estrecho = ancho <= 720;
    mostrar(boton, !estrecho);
    mostrar(audio, false);
  });
  observarCanvas.observe(hud);
  [boton, audio].forEach(control => control.addEventListener('click', evento => {
    const abrir = control.getAttribute('aria-expanded') === 'false';
    if (estrecho && abrir) mostrar(control === boton ? audio : boton, false);
    mostrar(control, abrir);
    if (evento.detail) document.getElementById('bitacora-xp-escenario').focus({ preventScroll: true });
  }));
  document.getElementById('bitacora-xp-abrir-diario').addEventListener('click', () => window.BitacoraXPLectura.abrirDiario());
})();
