/** Recursos se presenta en la primera visita. Agradecimientos solo se solicita desde el HUD. */
(() => {
  const ventana = document.getElementById('bitacora-xp-bienvenida');
  if (!ventana) return;
  const titulo = ventana.querySelector('h2');
  const contenido = ventana.querySelector('.bienvenida-recursos');
  const comenzar = ventana.querySelector('button');
  const acerca = document.getElementById('bitacora-xp-acerca');
  const agradecimientos = document.getElementById('bitacora-xp-agradecimientos');
  const escenario = document.getElementById('bitacora-xp-escenario');
  const hud = document.getElementById('bitacora-xp-hud');
  const lectura = document.getElementById('bitacora-xp-lectura');
  const orientacion = document.getElementById('bitacora-xp-orientacion');
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clave = 'bitacora_xp_bienvenida_vista';
  const gsap = window.gsap;
  let vista = false;
  try { vista = localStorage.getItem(clave) !== null; } catch { /* Solo durante esta visita. */ }
  let paginaSolicitada = null;
  let turno = 0;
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
    if (!paginaSolicitada || !preparada || hud.hidden || ventana.open || lectura.open || orientacion.open) return;
    ventana.showModal();
    if (!gsap || reducido.matches) return;
    animacion = gsap.timeline()
      .fromTo(ventana, { y: 12, scale: 0.99, opacity: 0 }, {
        y: 0, scale: 1, opacity: 1, duration: 0.44, ease: 'power2.out', clearProps: 'transform,opacity',
      })
      .fromTo([titulo, contenido], { opacity: 0.65, y: 3 }, {
        opacity: 1, y: 0, duration: 0.25, stagger: 0.05, clearProps: 'transform,opacity',
      }, 0.12);
    if (paginaSolicitada === 'agradecimientos') {
      animacion.fromTo(ventana, { '--opacidad-fondo': 0 }, {
        '--opacidad-fondo': 0.4, duration: 0.4, ease: 'power2.out',
      }, 0);
    }
  }

  async function solicitar(destinoFoco, slug = 'recursos') {
    if (ventana.open || paginaSolicitada === slug) return;
    paginaSolicitada = slug;
    preparada = false;
    retorno = destinoFoco;
    const epilogo = slug === 'agradecimientos';
    const botonHUD = epilogo ? agradecimientos : acerca;
    const solicitud = ++turno;
    (epilogo ? acerca : agradecimientos).removeAttribute('aria-busy');
    const tituloRespaldo = epilogo ? 'Agradecimientos' : 'Bitácora XP';
    botonHUD.setAttribute('aria-busy', 'true');
    try {
      const pagina = await (epilogo ? window.BitacoraXPData.obtenerAgradecimientos() : window.BitacoraXPData.obtenerRecursos());
      if (solicitud !== turno) return;
      const opciones = { RETURN_DOM_FRAGMENT: true, USE_PROFILES: { html: true } };
      const nombre = window.DOMPurify.sanitize(pagina.title?.rendered || '', opciones);
      titulo.textContent = nombre.textContent.trim() || tituloRespaldo;
      contenido.replaceChildren(window.DOMPurify.sanitize(pagina.content.rendered, opciones));
    } catch {
      if (solicitud !== turno) return;
      titulo.textContent = tituloRespaldo;
      contenido.textContent = epilogo ? 'No se pudieron cargar los agradecimientos.' : 'No se pudieron cargar los recursos. Puedes comenzar la aventura.';
    } finally {
      if (solicitud === turno) botonHUD.removeAttribute('aria-busy');
    }
    ventana.dataset.pagina = slug;
    comenzar.textContent = epilogo ? 'Cerrar' : 'Comenzar aventura';
    contenido.scrollTop = 0;
    preparada = true;
    presentar();
  }

  function cerrar() {
    if (cerrando || !ventana.open) return;
    cerrando = true;
    detenerScroll();
    animacion?.kill();
    const epilogo = paginaSolicitada === 'agradecimientos';
    function finalizar() {
      paginaSolicitada = null;
      preparada = false;
      ventana.close();
      ventana.style.removeProperty('--opacidad-fondo');
      gsap?.set([ventana, titulo, contenido], { clearProps: 'transform,opacity' });
      if (!epilogo && !vista) {
        vista = true;
        try { localStorage.setItem(clave, '1'); } catch { /* Conserva la decisión en memoria. */ }
      }
      cerrando = false;
      retorno.focus({ preventScroll: true });
      // Si el usuario eligió el epílogo mientras cargaba la primera bienvenida, esta sigue pendiente.
      if (epilogo && !vista) solicitar(escenario);
    }
    if (!gsap || reducido.matches) return finalizar();
    animacion = gsap.to(ventana, {
      ...(epilogo && { '--opacidad-fondo': 0 }),
      y: 8, opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: finalizar,
      clearProps: 'transform,opacity',
    });
  }

  comenzar.addEventListener('click', () => {
    if (cerrando) return;
    if (paginaSolicitada === 'recursos') window.BitacoraXPAudio?.activar();
    cerrar();
  });
  ventana.addEventListener('cancel', evento => {
    evento.preventDefault();
    cerrar();
  });
  acerca.addEventListener('click', () => solicitar(acerca));
  agradecimientos.addEventListener('click', () => solicitar(agradecimientos, 'agradecimientos'));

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
        !enlace.pathname.replace(/\/$/, '').endsWith('/' + paginaSolicitada)) return;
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
