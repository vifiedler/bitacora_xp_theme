/** Presenta la página Recursos al entrar por primera vez y desde «Acerca de». */
(() => {
  const ventana = document.getElementById('bitacora-xp-bienvenida');
  if (!ventana) return;
  const titulo = ventana.querySelector('h2');
  const contenido = ventana.querySelector('.bienvenida-recursos');
  const comenzar = ventana.querySelector('button');
  const acerca = document.getElementById('bitacora-xp-acerca');
  const escenario = document.getElementById('bitacora-xp-escenario');
  const hud = document.getElementById('bitacora-xp-hud');
  const lectura = document.getElementById('bitacora-xp-lectura');
  const orientacion = document.getElementById('bitacora-xp-orientacion');
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clave = 'bitacora_xp_bienvenida_vista';
  const gsap = window.gsap;
  let vista = false;
  try { vista = localStorage.getItem(clave) !== null; } catch { /* Solo durante esta visita. */ }
  let solicitada = false;
  let preparada = false;
  let cerrando = false;
  let animacion;
  let scroll;
  let retorno;

  function detenerScroll() {
    scroll?.kill();
    scroll = null;
  }

  function presentar() {
    if (!solicitada || !preparada || hud.hidden || ventana.open || lectura.open || orientacion.open) return;
    ventana.showModal();
    if (!gsap || reducido.matches) return;
    animacion = gsap.timeline()
      .fromTo(ventana, { y: 12, scale: 0.99, opacity: 0 }, {
        y: 0, scale: 1, opacity: 1, duration: 0.44, ease: 'power2.out', clearProps: 'transform,opacity',
      })
      .fromTo([titulo, contenido], { opacity: 0.65, y: 3 }, {
        opacity: 1, y: 0, duration: 0.25, stagger: 0.05, clearProps: 'transform,opacity',
      }, 0.12);
  }

  async function solicitar(destinoFoco) {
    if (solicitada) return;
    solicitada = true;
    retorno = destinoFoco;
    acerca.setAttribute('aria-busy', 'true');
    try {
      const pagina = await window.BitacoraXPData.obtenerRecursos();
      const opciones = { RETURN_DOM_FRAGMENT: true, USE_PROFILES: { html: true } };
      const nombre = window.DOMPurify.sanitize(pagina.title?.rendered || '', opciones);
      titulo.textContent = nombre.textContent.trim() || 'Bitácora XP';
      contenido.replaceChildren(window.DOMPurify.sanitize(pagina.content.rendered, opciones));
    } catch {
      titulo.textContent = 'Bitácora XP';
      contenido.textContent = 'No se pudieron cargar los recursos. Puedes comenzar la aventura.';
    }
    contenido.scrollTop = 0;
    acerca.removeAttribute('aria-busy');
    preparada = true;
    presentar();
  }

  function cerrar() {
    if (cerrando || !ventana.open) return;
    cerrando = true;
    detenerScroll();
    animacion?.kill();
    function finalizar() {
      solicitada = false;
      preparada = false;
      ventana.close();
      gsap?.set([ventana, titulo, contenido], { clearProps: 'transform,opacity' });
      if (!vista) {
        vista = true;
        try { localStorage.setItem(clave, '1'); } catch { /* Conserva la decisión en memoria. */ }
      }
      cerrando = false;
      retorno.focus({ preventScroll: true });
    }
    if (!gsap || reducido.matches) return finalizar();
    animacion = gsap.to(ventana, {
      y: 8, opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: finalizar,
      clearProps: 'transform,opacity',
    });
  }

  comenzar.addEventListener('click', () => {
    if (cerrando) return;
    window.BitacoraXPAudio?.activar();
    cerrar();
  });
  ventana.addEventListener('cancel', evento => {
    evento.preventDefault();
    cerrar();
  });
  acerca.addEventListener('click', () => solicitar(acerca));

  // El aviso de giro tiene prioridad. Al volver a horizontal se retoma la misma lectura.
  orientacion.addEventListener('bitacora:pedir-giro', () => {
    if (!ventana.open) return;
    detenerScroll();
    animacion?.progress(1);
    if (ventana.open) ventana.close();
  });
  const disponibilidad = new MutationObserver(presentar);
  disponibilidad.observe(hud, { attributes: true, attributeFilter: ['hidden'] });
  for (const panel of [orientacion, lectura]) {
    disponibilidad.observe(panel, { attributes: true, attributeFilter: ['open'] });
  }

  // Solo anima enlaces a anclas de esta lectura. La rueda, el tacto y el teclado conservan su scroll nativo.
  contenido.addEventListener('click', evento => {
    const enlace = evento.target.closest('a[href]');
    if (!enlace || enlace.target === '_blank' || evento.defaultPrevented || evento.button !== 0 ||
        evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    if (!enlace.hash || enlace.origin !== location.origin) return;
    if (!enlace.getAttribute('href').startsWith('#') && enlace.pathname !== location.pathname &&
        !enlace.pathname.replace(/\/$/, '').endsWith('/recursos')) return;
    let id;
    try { id = decodeURIComponent(enlace.hash.slice(1)); } catch { return; }
    const destino = contenido.querySelector('#' + CSS.escape(id));
    if (!destino) return;
    evento.preventDefault();
    detenerScroll();
    if (!destino.hasAttribute('tabindex') && destino.tabIndex < 0) destino.tabIndex = -1;
    destino.focus({ preventScroll: true });
    const posicion = contenido.scrollTop + destino.getBoundingClientRect().top - contenido.getBoundingClientRect().top;
    if (!gsap || reducido.matches) contenido.scrollTop = posicion;
    else scroll = gsap.to(contenido, { scrollTop: posicion, duration: 0.3, ease: 'power2.out' });
  });
  for (const evento of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    ventana.addEventListener(evento, detenerScroll, { passive: true });
  }
  reducido.addEventListener('change', () => {
    if (!reducido.matches) return;
    scroll?.progress(1);
    animacion?.progress(1);
  });
  if (!vista) solicitar(escenario);
})();
