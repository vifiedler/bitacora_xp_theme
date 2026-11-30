/**
 * Phaser mantiene una escena para los cuatro mundos definidos en BitacoraXPEscenario.
 * El atributo data-mundo elige el mapa inicial. El escenario entrega las interacciones a
 * BitacoraXPLectura, las etiquetas a BitacoraXPEtiquetas y el mundo activo a BitacoraXPAudio.
 * Se inicia al encontrar el contenedor de juego y mantiene privada la instancia de Phaser.
 */
(function () {
  'use strict';

  const contenedor = document.getElementById('bitacora-xp-escenario');
  if (!contenedor) return;

  const config = window.BitacoraXPEscenario;
  const mundoInicial = contenedor.dataset.mundo;
  const tituloInicial = document.title;
  const capasVisibles = ['hitos', 'descubrimientos', 'npc'];
  const interactivos = [];
  const obstaculos = [];
  let fondo;
  let mundo;
  let elementos;
  let salidas;
  let pisada;
  let vicente;
  let teclas;
  let mandos;
  let retirarEtiquetas;
  const hud = document.getElementById('bitacora-xp-hud');
  const lectura = document.getElementById('bitacora-xp-lectura');
  const orientacion = document.getElementById('bitacora-xp-orientacion');
  const bienvenida = document.getElementById('bitacora-xp-bienvenida');
  const aviso = document.getElementById('bitacora-xp-interaccion');
  const teclaDiario = 'j';
  document.getElementById('bitacora-xp-tecla-diario').textContent = teclaDiario.toUpperCase();
  let objetoIndicado;

  function indicar(objeto, tamano) {
    if (objeto === objetoIndicado) return;
    objetoIndicado = objeto;
    aviso.hidden = !objeto;
    if (objeto) {
      aviso.style.setProperty('--centro', (objeto.x + objeto.width / 2) / tamano.width * 100 + 'cqw');
      aviso.style.bottom = (1 - objeto.y / tamano.height) * 100 + '%';
    }
  }

  /**
   * Cada JSON de Tiled indica la imagen de fondo que debe cargarse junto a él.
   * El inventario puede compartir sprites entre mapas, por eso se deduplican sus rutas.
   */
  function preload() {
    this.load.on('loaderror', (archivo) => {
      console.error('[Bitácora XP] No se pudo cargar el recurso:', archivo.url);
    });
    const texturas = new Set();
    for (const [slug, datos] of Object.entries(config.mapas)) {
      this.load.once('filecomplete-json-' + slug, (clave, tipo, mapa) => {
        const imagen = mapa.layers.find((capa) => capa.type === 'imagelayer' && capa.name === 'fondo');
        if (imagen) this.load.image('fondo-' + slug, new URL(imagen.image, datos.mapa).href);
      });
      this.load.json(slug, datos.mapa);
      for (const ruta of Object.values(datos.sprites)) texturas.add(ruta);
    }
    for (const direccion of ['sur', 'norte', 'este', 'oeste']) {
      const clave = 'vicente_' + direccion;
      this.load.image(clave, config.recursos + 'sprites/personajes/' + clave + '.png');
    }
    for (const ruta of texturas) {
      this.load.image(ruta, config.recursos + ruta);
    }
  }

  /**
   * Sustituye los objetos del mundo dentro de la misma escena y coloca a Vicente en el punto de llegada.
   * @param {string} slug Clave del catálogo de mapas enviado por WordPress.
   * @param {string} spawn Nombre del punto de llegada en la capa spawns de Tiled.
   * @returns {boolean} El llamador actualiza el historial solo si pudo abrir el mapa.
   */
  function mostrarMapa(escena, slug, spawn) {
    const datos = config.mapas[slug];
    const mapa = escena.cache.json.get(slug);
    const imagen = mapa?.layers.find((capa) => capa.name === 'fondo');
    const spawns = mapa?.layers.find((capa) => capa.name === 'spawns')?.objects;
    const inicio = spawns?.find((punto) => punto.point && punto.name === spawn);
    if (!inicio || !imagen || !escena.textures.exists('fondo-' + slug)) {
      console.error('[Bitácora XP] No se pudo abrir el mapa', slug, spawn);
      return false;
    }

    mandos?.limpiar();
    if (mundo) BitacoraXPLectura.cancelar();
    elementos.clear(true, true);
    interactivos.length = 0;
    obstaculos.length = 0;
    mundo = slug;
    indicar(null);
    hud.dataset.mundo = slug;
    document.getElementById('bitacora-xp-ubicacion').textContent = datos.nombre;
    fondo = imagen;
    salidas = mapa.layers.find((capa) => capa.name === 'salidas').objects;
    pisada = new Phaser.Geom.Rectangle(0, 0, 2 * mapa.tilewidth, mapa.tileheight);
    contenedor.dataset.mundo = slug;
    document.getElementById('bitacora-xp-mundo').textContent = datos.nombre;
    document.title = slug === mundoInicial ? tituloInicial : datos.nombre;
    elementos.add(escena.add.image(fondo.x, fondo.y, 'fondo-' + slug).setOrigin(0));
    for (const capa of mapa.layers) {
      const esInteractiva = capasVisibles.includes(capa.name);
      if (!esInteractiva && capa.name !== 'colisiones') continue;
      for (const objeto of capa.objects) {
        // El origen de Vicente está entre los pies. Su pisada mide dos tiles por uno.
        obstaculos.push(new Phaser.Geom.Rectangle(
          objeto.x - mapa.tilewidth, objeto.y,
          objeto.width + 2 * mapa.tilewidth, objeto.height + mapa.tileheight
        ));
        if (!esInteractiva) continue;
        const textura = datos.sprites[objeto.name];
        if (!textura) {
          console.error('[Bitácora XP] Falta la asignación de sprite para', objeto.name);
          continue;
        }
        elementos.add(escena.add.image(objeto.x, objeto.y, textura).setOrigin(0).setName(objeto.name));
        interactivos.push({ capa: capa.name, objeto });
      }
    }
    vicente = escena.add.image(inicio.x, inicio.y, 'vicente_sur').setOrigin(0.5, 1).setName('vicente');
    elementos.add(vicente);
    retirarEtiquetas?.();
    const hitos = mapa.layers.find((capa) => capa.name === 'hitos');
    retirarEtiquetas = BitacoraXPEtiquetas.mostrar(escena, hitos?.objects || []);
    escena.input.keyboard.resetKeys();
    window.BitacoraXPAudio.cambiarMundo(slug);
    return true;
  }

  /**
   * Cada botón conserva el conjunto de dedos que lo presionan. Así es posible mantener una
   * dirección mientras otro dedo pulsa A. Al cerrar la escena se retiran también los eventos del Canvas.
   */
  function crearControlesTactiles(escena) {
    const capa = escena.add.container().setName('controles-tactiles').setDepth(100).setScrollFactor(0);
    const cruceta = escena.add.container();
    const acciones = escena.add.container();
    capa.add([cruceta, acciones]);
    const botones = new Map();
    const capturas = new Map();
    const canvas = escena.game.canvas;
    const tinta = 0x182f38;
    const crema = 0xfff8e2;
    const centro = escena.add.graphics().fillStyle(tinta).fillRect(48, 48, 48, 48);
    cruceta.add(centro);

    function crearBoton(grupo, nombre, x, y, giro, radio) {
      const cara = escena.add.graphics().setPosition(x, y).setRotation(giro).setName(nombre);
      grupo.add(cara);
      const dedos = new Set();
      function pintar() {
        const activo = dedos.size > 0;
        const borde = activo ? 0xffdc81 : crema;
        cara.clear().fillStyle(tinta);
        if (radio) {
          cara.fillCircle(0, 0, radio);
          cara.fillStyle(borde).fillCircle(0, 0, radio - 2);
          cara.fillStyle(activo ? 0x73552d : nombre === 'A' ? 0x914454 : 0x405a64).fillCircle(0, 0, radio - 4);
        } else {
          cara.fillRect(-24, -24, 48, 48);
          cara.fillStyle(borde).fillRect(-21, -21, 42, 42);
          cara.fillStyle(activo ? 0x73552d : 0x354b52).fillRect(-19, -19, 38, 38);
          cara.fillStyle(borde).fillTriangle(0, -10, -10, 5, 10, 5);
        }
      }
      const mitad = Math.max(24, radio);
      cara.setInteractive(new Phaser.Geom.Rectangle(-mitad, -mitad, mitad * 2, mitad * 2), Phaser.Geom.Rectangle.Contains);
      cara.on('pointerdown', puntero => {
        if (hud.dataset.entrada !== 'tactil' || juegoBloqueado()) return;
        if (dedos.has(puntero.id)) return;
        const primera = dedos.size === 0;
        dedos.add(puntero.id);
        asociarCaptura(puntero);
        pintar();
        if (primera && nombre === 'A') interactuarCerca();
        if (primera && nombre === 'B') BitacoraXPLectura.cerrar();
      });
      const soltar = puntero => { if (dedos.delete(puntero.id)) pintar(); };
      cara.on('pointerout', soltar);
      botones.set(nombre, { cara, dedos, pintar, soltar });
      pintar();
      if (radio) {
        const letra = escena.add.text(x, y, nombre, {
          fontFamily: '"Pixelify Sans", monospace', fontStyle: 'bold', fontSize: '28px', color: '#fff8e2',
        }).setOrigin(0.5);
        grupo.add(letra);
        document.fonts.ready.then(() => { if (letra.scene) letra.updateText(); });
      }
    }

    crearBoton(cruceta, 'arriba', 72, 24, 0, 0);
    crearBoton(cruceta, 'derecha', 120, 72, Math.PI / 2, 0);
    crearBoton(cruceta, 'abajo', 72, 120, Math.PI, 0);
    crearBoton(cruceta, 'izquierda', 24, 72, -Math.PI / 2, 0);
    crearBoton(acciones, 'A', -30, -68, 0, 29);
    crearBoton(acciones, 'B', -88, -26, 0, 24);

    function ubicar() {
      const rect = escena.game.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      // Las medidas locales de los mandos representan píxeles CSS del Canvas visible.
      capa.setScale(escena.scale.gameSize.width / rect.width, escena.scale.gameSize.height / rect.height);
      const margen = Math.min(16, rect.width * 0.025);
      const ubicacion = document.getElementById('bitacora-xp-ubicacion').getBoundingClientRect();
      const estilo = getComputedStyle(hud);
      const seguro = lado => parseFloat(estilo.getPropertyValue('--seguro-' + lado)) || 0;
      const izquierda = Math.max(0, seguro('izquierda') - rect.left);
      const derecha = Math.min(rect.width, window.innerWidth - seguro('derecha') - rect.left);
      const bajo = Math.min(rect.height, window.innerHeight - seguro('inferior') - rect.top);
      const base = ubicacion.height && ubicacion.top < rect.bottom ? Math.min(bajo, ubicacion.top - rect.top) : bajo;
      const escalaPreferida = Phaser.Math.Clamp(rect.height / 400, 1, 1.15);
      const escala = Math.min(escalaPreferida, (derecha - izquierda - 3 * margen) / 256, (base - 2 * margen) / 144);
      cruceta.setScale(escala).setPosition(izquierda + margen, base - margen - 144 * escala);
      acciones.setScale(escala).setPosition(derecha - margen, bajo - margen);
    }
    function limpiar() {
      capturas.clear();
      for (const boton of botones.values()) {
        if (!boton.dedos.size) continue;
        boton.dedos.clear();
        boton.pintar();
      }
    }
    function sincronizar() {
      limpiar();
      capa.setVisible(hud.dataset.entrada === 'tactil' && !juegoBloqueado());
      for (const { cara } of botones.values()) cara.input.enabled = capa.visible;
      if (capa.visible) ubicar();
    }
    const soltar = puntero => botones.forEach(boton => boton.soltar(puntero));
    // Phaser procesa TouchEvent. El pointerId de la captura implícita del Canvas
    // pertenece a PointerEvent y puede diferir del identificador del mismo dedo.
    function iniciarCaptura(evento) {
      if (capa.visible && evento.pointerType === 'touch') {
        capturas.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      }
    }
    function asociarCaptura(puntero) {
      const toque = Array.from(puntero.event.changedTouches || []).find(t => t.identifier === puntero.identifier);
      if (!toque) return;
      for (const captura of capturas.values()) {
        if (!captura.puntero && Math.abs(captura.x - toque.clientX) < 1 && Math.abs(captura.y - toque.clientY) < 1) {
          captura.puntero = puntero;
          break;
        }
      }
    }
    function terminarCaptura(evento) {
      const captura = capturas.get(evento.pointerId);
      if (captura?.puntero) soltar(captura.puntero);
      capturas.delete(evento.pointerId);
    }
    canvas.addEventListener('pointerdown', iniciarCaptura);
    canvas.addEventListener('lostpointercapture', terminarCaptura);
    canvas.addEventListener('pointerup', terminarCaptura);
    canvas.addEventListener('pointercancel', terminarCaptura);
    const cambioLectura = new MutationObserver(sincronizar);
    cambioLectura.observe(lectura, { attributes: true, attributeFilter: ['open'] });
    cambioLectura.observe(orientacion, { attributes: true, attributeFilter: ['open'] });
    cambioLectura.observe(bienvenida, { attributes: true, attributeFilter: ['open'] });
    const cambios = new MutationObserver(sincronizar);
    cambios.observe(hud, { attributes: true, attributeFilter: ['data-entrada', 'data-mundo'] });
    sincronizar();
    escena.scale.on('resize', ubicar);
    const orientacionViewport = window.matchMedia('(orientation: portrait)');
    orientacionViewport.addEventListener('change', limpiar);
    escena.input.on('pointerup', soltar);
    escena.input.on('pointerupoutside', soltar);
    window.addEventListener('blur', limpiar);
    escena.events.once('shutdown', () => {
      cambios.disconnect();
      cambioLectura.disconnect();
      limpiar();
      canvas.removeEventListener('pointerdown', iniciarCaptura);
      canvas.removeEventListener('lostpointercapture', terminarCaptura);
      canvas.removeEventListener('pointerup', terminarCaptura);
      canvas.removeEventListener('pointercancel', terminarCaptura);
      escena.scale.off('resize', ubicar);
      orientacionViewport.removeEventListener('change', limpiar);
      escena.input.off('pointerup', soltar);
      escena.input.off('pointerupoutside', soltar);
      window.removeEventListener('blur', limpiar);
      capa.destroy();
      mandos = null;
    });
    return { limpiar, pulsado: nombre => botones.get(nombre).dedos.size > 0 };
  }

  /**
   * Monta el mundo inicial, ajusta el HUD al rectángulo visible del Canvas y conecta teclado e historial.
   * Los cambios de mundo reutilizan estos listeners hasta el evento shutdown de la escena.
   */
  function create() {
    elementos = this.add.group();
    const entrada = history.state?.bitacoraXP;
    const spawn = entrada?.mundo === mundoInicial ? entrada.spawn : config.mapas[mundoInicial].spawn;
    if (!mostrarMapa(this, mundoInicial, spawn)) return;
    const ubicarDialogo = () => {
      const rect = this.game.canvas.getBoundingClientRect();
      lectura.style.setProperty('--bitacora-ancho-canvas', rect.width + 'px');
      Object.assign(hud.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
      hud.hidden = false;
      const borde = rect.bottom;
      lectura.style.setProperty('--bitacora-bajo-canvas', Math.max(0, document.documentElement.clientHeight - borde) + 'px');
    };
    ubicarDialogo();
    this.scale.on('resize', ubicarDialogo);
    const refrescarEscala = () => {
      this.scale.getParentBounds();
      this.scale.refresh();
    };
    const observarEscenario = new ResizeObserver(refrescarEscala);
    observarEscenario.observe(contenedor);
    document.addEventListener('fullscreenchange', refrescarEscala);
    mandos = crearControlesTactiles(this);
    history.replaceState({ ...history.state, bitacoraXP: { mundo, spawn } }, '');
    const volver = (evento) => {
      const destino = evento.state?.bitacoraXP;
      if (!destino || !config.mapas[destino.mundo]) return;
      mostrarMapa(this, destino.mundo, destino.spawn);
    };
    window.addEventListener('popstate', volver);
    const inicio = document.getElementById('bitacora-xp-inicio');
    const irAInicio = evento => {
      if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey || evento.button !== 0) return;
      evento.preventDefault();
      const destino = 'plaza-central';
      const llegada = config.mapas[destino].spawn;
      if (mundo !== destino && mostrarMapa(this, destino, llegada)) {
        history.pushState({ bitacoraXP: { mundo: destino, spawn: llegada } }, '', inicio.href);
      }
      contenedor.focus({ preventScroll: true });
    };
    inicio.addEventListener('click', irAInicio);
    const teclado = this.input.keyboard;
    teclas = teclado.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT');
    const reiniciarTeclas = () => teclado.resetKeys();
    contenedor.addEventListener('blur', reiniciarTeclas);
    contenedor.addEventListener('keydown', accionar);
    this.events.once('shutdown', () => {
      window.BitacoraXPAudio.cambiarMundo(null);
      BitacoraXPLectura.cancelar();
      this.scale.off('resize', ubicarDialogo);
      observarEscenario.disconnect();
      document.removeEventListener('fullscreenchange', refrescarEscala);
      retirarEtiquetas?.();
      window.removeEventListener('popstate', volver);
      inicio.removeEventListener('click', irAInicio);
      hud.hidden = true;
      contenedor.removeEventListener('blur', reiniciarTeclas);
      contenedor.removeEventListener('keydown', accionar);
      interactivos.length = 0;
      obstaculos.length = 0;
      vicente = null;
    });
    if (document.activeElement === document.body) contenedor.focus({ preventScroll: true });
  }

  // Recorta el recorrido al primer borde que cruce. El otro eje puede seguir avanzando.
  function limitarPorColision(desde, hasta, transversal, horizontal) {
    for (const zona of obstaculos) {
      const fuera = horizontal
        ? transversal <= zona.top || transversal >= zona.bottom
        : transversal <= zona.left || transversal >= zona.right;
      if (fuera) continue;
      const inicio = horizontal ? zona.left : zona.top;
      const fin = horizontal ? zona.right : zona.bottom;
      if (desde <= inicio && hasta > inicio) hasta = inicio;
      if (desde >= fin && hasta < fin) hasta = fin;
    }
    return hasta;
  }

  function juegoBloqueado() {
    return orientacion.open || lectura.open || bienvenida.open || contenedor.inert || !vicente;
  }

  /**
   * Combina teclado y cruceta en un vector. Normalizarlo conserva la velocidad en diagonal.
   * El paso se limita tras un frame largo y se resuelven los ejes por separado antes de comprobar la salida.
   */
  function update(tiempo, delta) {
    const tecladoActivo = document.activeElement === contenedor;
    const tactil = hud.dataset.entrada === 'tactil';
    if (juegoBloqueado() || (!tecladoActivo && !tactil)) {
      indicar(null);
      return;
    }
    indicar(interactivoCercano()?.objeto, this.scale.gameSize);
    const derecha = (tecladoActivo && (teclas.D.isDown || teclas.RIGHT.isDown)) || (tactil && mandos.pulsado('derecha'));
    const izquierda = (tecladoActivo && (teclas.A.isDown || teclas.LEFT.isDown)) || (tactil && mandos.pulsado('izquierda'));
    const abajo = (tecladoActivo && (teclas.S.isDown || teclas.DOWN.isDown)) || (tactil && mandos.pulsado('abajo'));
    const arriba = (tecladoActivo && (teclas.W.isDown || teclas.UP.isDown)) || (tactil && mandos.pulsado('arriba'));
    const dx = Number(derecha) - Number(izquierda);
    const dy = Number(abajo) - Number(arriba);
    if (!dx && !dy) return;

    const paso = 210 * Math.min(delta, 50) / 1000 / Math.hypot(dx, dy);
    const direccion = dx ? (dx > 0 ? 'este' : 'oeste') : (dy > 0 ? 'sur' : 'norte');
    vicente.setTexture('vicente_' + direccion);
    const x = Phaser.Math.Clamp(vicente.x + dx * paso, vicente.width / 2, fondo.imagewidth - vicente.width / 2);
    const y = Phaser.Math.Clamp(vicente.y + dy * paso, vicente.height, fondo.imageheight);
    vicente.x = limitarPorColision(vicente.x, x, vicente.y, true);
    vicente.y = limitarPorColision(vicente.y, y, vicente.x, false);
    pisada.setPosition(vicente.x - pisada.width / 2, vicente.y - pisada.height);
    const salida = salidas.find(({ x, y, width, height }) =>
      pisada.right >= x && pisada.left <= x + width && pisada.bottom >= y && pisada.top <= y + height
    );
    if (salida) {
      const destino = salida.properties.find((p) => p.name === 'destino').value.replace(/_/g, '-');
      const spawn = salida.properties.find((p) => p.name === 'spawn_destino').value;
      if (mostrarMapa(this, destino, spawn)) {
        history.pushState({ bitacoraXP: { mundo: destino, spawn } }, '', config.mapas[destino].url || location.href);
      }
    }
  }

  function accionar(evento) {
    if (evento.altKey || evento.metaKey || evento.ctrlKey) return;
    const tecla = evento.key.toLowerCase();
    if (!['e', 'enter', teclaDiario].includes(tecla)) return;
    evento.preventDefault();
    if (evento.repeat) return;
    if (tecla === teclaDiario) {
      window.BitacoraXPLectura.abrirDiario();
      return;
    }

    interactuarCerca();
  }

  /**
   * E, Enter y A comparten el mismo destino. La capa decide el tipo de lectura y el nombre de Tiled identifica el registro.
   */
  function interactuarCerca() {
    if (juegoBloqueado()) return;
    const cercano = interactivoCercano();
    if (cercano) window.BitacoraXPLectura.interactuar(cercano.capa, cercano.objeto.name, mundo);
  }

  function interactivoCercano() {
    let cercano;
    let distanciaMinima = 36;
    for (const candidato of interactivos) {
      const { x, y, width, height } = candidato.objeto;
      const dx = vicente.x - Phaser.Math.Clamp(vicente.x, x, x + width);
      const dy = vicente.y - Phaser.Math.Clamp(vicente.y, y, y + height);
      const distancia = Math.hypot(dx, dy);
      if (distancia <= distanciaMinima) {
        cercano = candidato;
        distanciaMinima = distancia;
      }
    }
    return cercano;
  }

  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: contenedor,
    width: 1440,
    height: 900,
    // Los puntos de Tiled ya son enteros. El redondeo de Canvas ampliaría los PNG medio píxel.
    antialias: false,
    roundPixels: false,
    audio: { noAudio: true },
    input: { keyboard: { target: contenedor }, mouse: false, touch: { capture: false }, activePointers: 2, gamepad: false },
    // Escala el mapa y sus sprites juntos, manteniendo visible el escenario completo.
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    scene: { preload, create, update },
  });
}());
