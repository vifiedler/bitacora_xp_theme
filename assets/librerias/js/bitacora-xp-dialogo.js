/**
 * BitacoraXPDialogo controla el cuadro inferior compartido por reflexiones, NPC y descubrimientos.
 * Lectura le entrega texto o una función de carga y utiliza abrir, avanzar, cerrar, cancelar y estado.
 * DOMPurify prepara los párrafos HTML, Typed.js escribe el texto y GSAP anima el cuadro y sus transiciones.
 */
(function () {
  'use strict';

  const vista = document.getElementById('bitacora-xp-dialogo');
  if (!vista) return;
  const panel = vista.closest('dialog');
  const escenario = document.getElementById('bitacora-xp-escenario');
  const hud = document.getElementById('bitacora-xp-hud');
  const encabezado = vista.querySelector('h2');
  const nombre = vista.querySelector('.dialogo-nombre');
  const titulo = vista.querySelector('.dialogo-titulo');
  const contador = vista.querySelector('.dialogo-contador');
  const texto = vista.querySelector('.dialogo-texto');
  const anuncio = vista.querySelector('.dialogo-anuncio');
  const boton = vista.querySelector('button');
  const accion = boton.querySelector('.dialogo-accion');
  const tituloOriginal = panel.getAttribute('aria-labelledby');
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tiempos = { escritura: 15, apertura: 0.3, cierre: 0.2, cambio: 0.18 };
  let estado = 'closed';
  let parrafos = [];
  let indice = 0;
  let animacion;
  let escritura;
  let observador;
  let eventos;

  /**
   * Acepta texto plano o párrafos HTML de WordPress. Conserva los límites de párrafo al extraer el texto.
   */
  function separarParrafos(cadena) {
    const fuente = cadena.replace(/\r\n?/g, '\n');
    if (!/^\s*(?:<!--[\s\S]*?-->\s*)*<(?:p|div|br)\b/i.test(fuente)) {
      return fuente.split(/[\n\u2029]+/).map(p => p.trim()).filter(Boolean);
    }
    const fragmento = DOMPurify.sanitize(fuente, {
      RETURN_DOM_FRAGMENT: true, ALLOWED_TAGS: ['p', 'div', 'br'], ALLOWED_ATTR: [],
    });
    for (const salto of fragmento.querySelectorAll('br')) salto.replaceWith('\n');
    for (const bloque of fragmento.querySelectorAll('p, div')) {
      bloque.prepend('\u2029');
      bloque.append('\u2029');
    }
    return fragmento.textContent.split('\u2029').map(p => p.trim()).filter(Boolean);
  }

  /**
   * Desconecta el observador antes de destruir Typed para que una escritura anterior deje de actualizar el párrafo visible.
   */
  function detenerEscritura() {
    observador?.disconnect();
    observador = null;
    escritura?.destroy();
    escritura = null;
  }

  function completar() {
    if (estado !== 'typing') return;
    detenerEscritura();
    texto.textContent = parrafos[indice];
    anuncio.textContent = parrafos[indice];
    estado = 'waiting';
    accion.textContent = indice + 1 === parrafos.length ? 'Finalizar lectura' : 'Continuar';
  }

  function escribir() {
    estado = 'typing';
    texto.textContent = '';
    anuncio.textContent = '';
    if (parrafos.length > 1) contador.textContent = `${indice + 1} de ${parrafos.length}`;
    accion.textContent = 'Completar';
    if (reducido.matches) {
      completar();
      return;
    }
    const original = parrafos[indice];
    // Typed interpreta ^ y el acento grave como órdenes incluso en modo texto.
    // Su progreso marca la longitud visible; solo el texto original llega al panel.
    const progreso = document.createElement('span');
    observador = new MutationObserver(() => {
      texto.textContent = original.slice(0, progreso.textContent.length);
    });
    observador.observe(progreso, { childList: true });
    escritura = new Typed(progreso, {
      strings: [original.replace(/[\x60^]/g, '·')], contentType: 'text',
      typeSpeed: tiempos.escritura, loop: false, showCursor: false,
      autoInsertCss: false, onComplete: completar,
    });
  }

  /**
   * Punto común del cierre y la cancelación inmediata. Libera la sesión de eventos, la escritura y la animación,
   * restaura el foco del escenario y publica bitacora:dialogo-cerrado.
   */
  function finalizar() {
    if (estado === 'closed') return;
    eventos.abort();
    eventos = null;
    detenerEscritura();
    animacion?.kill();
    animacion = null;
    gsap.set([panel, texto], { clearProps: 'opacity,transform' });
    escenario.inert = false;
    hud.inert = false;
    if (panel.open) panel.close();
    escenario.focus({ preventScroll: true });
    vista.hidden = true;
    panel.removeAttribute('data-dialogo');
    panel.classList.remove('position-fixed', 'z-2');
    panel.setAttribute('aria-labelledby', tituloOriginal);
    texto.parentElement.replaceChildren(texto);
    texto.textContent = anuncio.textContent = nombre.textContent = '';
    contador.hidden = true;
    contador.textContent = '';
    parrafos = [];
    estado = 'closed';
    panel.dispatchEvent(new CustomEvent('bitacora:dialogo-cerrado', { bubbles: true }));
  }

  function cerrar() {
    if (estado === 'closed' || estado === 'closing') return;
    window.BitacoraXPAudio.interaccion();
    estado = 'closing';
    detenerEscritura();
    animacion?.kill();
    if (reducido.matches || !panel.open) {
      finalizar();
      return;
    }
    animacion = gsap.to(panel, {
      opacity: 0, y: 6, duration: tiempos.cierre, ease: 'power2.in', onComplete: finalizar,
    });
  }

  /**
   * Acción compartida por E, Enter y el botón HTML. En typing completa el párrafo y consume la pulsación.
   * En waiting cambia de párrafo o cierra. Durante opening y closing se ignora el avance.
   */
  function avanzar() {
    if (estado === 'typing') {
      window.BitacoraXPAudio.interaccion();
      completar();
      return;
    }
    if (estado !== 'waiting') return;
    if (indice + 1 === parrafos.length) {
      cerrar();
      return;
    }
    indice++;
    window.BitacoraXPAudio.interaccion();
    if (reducido.matches) {
      escribir();
      return;
    }
    estado = 'opening';
    animacion = gsap.to(texto, {
      opacity: 0, duration: tiempos.cambio, ease: 'power2.inOut',
      onComplete: () => {
        gsap.set(texto, { clearProps: 'opacity' });
        escribir();
      },
    });
  }

  function presentar(hablante, partes) {
    parrafos = partes;
    indice = 0;
    nombre.textContent = hablante;
    contador.hidden = parrafos.length === 1;
    if (!contador.hidden) contador.textContent = `1 de ${parrafos.length}`;
    boton.hidden = false;
    accion.textContent = 'Completar';
    for (const parrafo of parrafos) {
      const medida = document.createElement('p');
      medida.className = 'invisible mb-0';
      medida.setAttribute('aria-hidden', 'true');
      medida.textContent = parrafo;
      texto.parentElement.append(medida);
    }
    boton.focus({ preventScroll: true });
    if (reducido.matches) escribir();
    else {
      animacion = gsap.fromTo(panel, { opacity: 0, y: 8 }, {
        opacity: 1, y: 0, duration: tiempos.apertura, ease: 'power3.out', onComplete: escribir,
      });
    }
  }

  /**
   * Abre una sesión y bloquea el escenario durante la lectura.
   * @param {string} hablante Nombre inicial que identifica al personaje o a la reflexión.
   * @param {string|Function} fuente Texto o función asíncrona que entrega hablante, texto y un alPresentar opcional.
   * @returns {boolean} Indica si el controlador aceptó la apertura.
   */
  function abrir(hablante, fuente, tituloLectura = '') {
    if (estado !== 'closed' || panel.open) return false;
    const partes = typeof fuente === 'string' ? separarParrafos(fuente) : [];
    if (!partes.length && typeof fuente !== 'function') return false;
    estado = 'opening';
    vista.hidden = false;
    nombre.textContent = hablante;
    titulo.hidden = !tituloLectura;
    titulo.textContent = tituloLectura;
    vista.dataset.mundo = escenario.dataset.mundo;
    vista.querySelector('.dialogo-mundo').textContent = document.getElementById('bitacora-xp-mundo').textContent;
    boton.hidden = !partes.length;
    panel.classList.add('position-fixed', 'z-2');
    panel.setAttribute('data-dialogo', '');
    panel.setAttribute('aria-labelledby', encabezado.id);
    panel.show();
    escenario.inert = true;
    hud.inert = true;
    eventos = new AbortController();
    const opciones = { signal: eventos.signal };
    boton.addEventListener('click', avanzar, opciones);
    panel.addEventListener('close', () => { if (!panel.open) finalizar(); }, opciones);
    reducido.addEventListener('change', () => {
      if (!reducido.matches) return;
      animacion?.progress(1);
      completar();
    }, opciones);
    if (partes.length) presentar(hablante, partes);
    else cargar(hablante, fuente, eventos.signal);
    panel.dispatchEvent(new CustomEvent('bitacora:dialogo-abierto', { bubbles: true }));
    return true;
  }

  /**
   * Comprueba la señal de la sesión después de esperar los datos. Si ya se cerró, la respuesta tardía pierde su destino.
   */
  async function cargar(hablante, obtener, sesion) {
    texto.textContent = anuncio.textContent = 'Cargando…';
    try {
      const lectura = await obtener();
      if (sesion.aborted || estado !== 'opening') return;
      if (!lectura) {
        finalizar();
        return;
      }
      const partes = separarParrafos(lectura.texto);
      if (!partes.length) throw new Error('El contenido del diálogo está vacío.');
      presentar(lectura.hablante, partes);
      lectura.alPresentar?.();
    } catch (error) {
      if (sesion.aborted || estado !== 'opening') return;
      console.error('[Bitácora XP] Error de lectura:', error);
      presentar(hablante, ['No se pudo cargar el contenido. Cierra y vuelve a intentarlo.']);
    }
  }

  window.BitacoraXPDialogo = Object.freeze({ abrir, avanzar, cerrar, cancelar: finalizar, get estado() { return estado; } });
}());
