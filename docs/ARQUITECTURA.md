# Arquitectura de Bitácora XP

Bitácora XP presenta el diario reflexivo como un recorrido por cuatro mapas. Desde Plaza Central, el jugador puede visitar GachaVault, SINAPSIS y Entre Versos para leer qué hizo y qué aprendió en cada sesión, conversar con NPC y registrar descubrimientos. WordPress entrega el HTML inicial y el contenido editorial. Una vez dentro del juego, Phaser cambia el mundo en la misma página.

## De la plantilla al primer mapa

1. `functions.php` incluye `assets/assets.php`. Este carga, entre otros, `mapas-functions.php` y `js-functions.php` de `assets/includes/`. El primero relaciona cada mundo con su plantilla, archivo Tiled, punto de llegada y enlace de WordPress.
2. La portada sigue la ruta `front-page.php → template-parts/content-front-page.php → assets/modulos/plaza-central.php`. Las páginas interiores siguen `page-{mundo}.php → template-parts/content-page-{mundo}.php → assets/modulos/{mundo}.php`. Cada módulo PHP pasa el identificador de mundo a `template-parts/escenario.php`.
3. La plantilla compartida prepara el contenedor Phaser con `data-mundo`, el HUD de `template-parts/controles.php`, el diálogo de lectura, el aviso de orientación y la plantilla del diario. Los textos del HUD proceden de la página `controles` mediante SCF, con respaldos definidos en PHP.
4. En el pie de página, los clientes de datos reciben sus configuraciones y la precarga inicia las dos consultas narrativas en paralelo. Phaser inicia su propia carga de mapas y texturas. Las lecturas y etiquetas pueden reutilizar una petición que aún esté pendiente.
5. `preload` carga los cuatro archivos `.tmj` de `assets/librerias/mapas/`, los fondos indicados por sus capas y las texturas de `assets/librerias/recursos/`. `create` monta el mundo inicial, restaura el punto de llegada del historial cuando corresponde y conecta los controles. `mostrarMapa` notifica a audio una vez montado el mapa.

## Qué plantilla resuelve WordPress

La portada tiene su propia plantilla. Para las páginas interiores, `bitacora_xp_mundo_actual()` reconoce la plantilla asignada o, cuando se usa la predeterminada, el slug con o sin el prefijo `mundo-`. El filtro `page_template_hierarchy` antepone la plantilla del mundo reconocido a las candidatas de WordPress. El catálogo central determina estos cuatro puntos de entrada. [Selección de mapas y enlaces](../assets/includes/mapas-functions.php)

| Mundo | Plantilla principal | Parte de contenido en `template-parts/` | Módulo en `assets/modulos/` |
| --- | --- | --- | --- |
| Plaza Central | `front-page.php` | `content-front-page.php` | `plaza-central.php` |
| GachaVault | `page-gachavault.php` | `content-page-gachavault.php` | `gachavault.php` |
| SINAPSIS | `page-sinapsis.php` | `content-page-sinapsis.php` | `sinapsis.php` |
| Entre Versos | `page-entre-versos.php` | `content-page-entre-versos.php` | `entre-versos.php` |

Cada módulo pasa su identificador como tercer argumento de `get_template_part()`. Para cambiar el marcado común a los cuatro mundos, la pieza que lo recibe es `template-parts/escenario.php`. Para cambiar qué URL representa un mundo en el historial, `bitacora_xp_enlace_mapa()` busca la página publicada por slug y usa `get_posts()` por plantilla asignada como respaldo.

Las páginas ordinarias que llegan a `page.php` recorren la consulta principal mediante `have_posts()` y `the_post()`. Allí se carga `content-page.php`, los comentarios cuando corresponden y la barra lateral. Tanto las páginas ordinarias como las jugables pasan por `header.php` y `footer.php`. En las ordinarias se incluyen los menús y el pie con widgets. En las jugables se conservan los hooks `wp_head()`, `wp_body_open()` y `wp_footer()`. La cabecera pasa el HTML de `wp_head()` por el mismo normalizador HTML5 que se aplica a los formularios de búsqueda. [Cabecera](../header.php) · [Pie](../footer.php) · [Filtros de plantilla](../inc/template-functions.php)

## Registros del tema y componentes PHP

| Dónde intervenir | Responsabilidad |
| --- | --- |
| [functions.php](../functions.php) | En `after_setup_theme` registra los soportes del tema, la ubicación heredada `menu-1` y el ancho de contenido. En `widgets_init` registra `sidebar-1`. En `wp_enqueue_scripts` encola la hoja base y, cuando corresponde, las respuestas a comentarios. Incorpora las funciones de plantilla y del personalizador de `inc/`. |
| [assets.php](../assets/assets.php) | Carga una vez los includes de mapas, CSS, JavaScript, menús y widgets. El registro de scripts y las configuraciones JSON se detallan en la sección siguiente de módulos. |
| [menu-functions.php](../assets/includes/menu-functions.php) | Registra las ubicaciones superior y móvil en `after_setup_theme`. Las plantillas de navegación llaman a `wp_nav_menu()` con el walker que construye los desplegables de Bootstrap. La selección conserva `menu-1` como respaldo. |
| [widgets-functions.php](../assets/includes/widgets-functions.php) | El filtro `use_widgets_block_editor` selecciona el editor clásico. En `widgets_init` registra `footer_1` a `footer_5`. La plantilla del pie consulta `is_active_sidebar()` antes de imprimir cada zona con `dynamic_sidebar()`. |

**Del campo SCF al control.** En `template-parts/controles.php`, `get_page_by_path()` localiza la página publicada `controles`. Su ID se pasa a `get_field()` para leer los doce textos de movimiento y audio. Los valores vacíos conservan el texto de respaldo. El PHP usa `esc_html()` para las etiquetas visibles y `esc_attr()` para los atributos. El enlace de inicio usa `esc_url()`. El controlador del HUD enlaza el slider y el botón a partir de sus ID y actualiza el porcentaje y `aria-pressed`. [Plantilla del HUD](../template-parts/controles.php)

Los campos narrativos y las URL musicales siguen otro recorrido. PHP entrega al navegador las rutas públicas mediante `wp_add_inline_script()` y `wp_json_encode()`. JavaScript consulta los campos SCF por la REST API de WordPress. Los descubrimientos proceden del servicio PHP/MySQL indicado en `BitacoraXPExtrasConfig`. La sección «Dos orígenes de datos» detalla ambos contratos.

## Hojas de estilo y alcance

| Hoja | Uso y alcance |
| --- | --- |
| [style.css](../style.css) y [style-rtl.css](../style-rtl.css) | Base heredada de Underscores. La cabecera de `style.css` identifica el tema. WordPress registra la hoja con el dato RTL `replace` para seleccionar la variante de derecha a izquierda cuando corresponda. |
| [general.css](../assets/librerias/css/general.css) | Base compartida sobre el estilo del tema, Bootstrap y las fuentes de Google. Ajusta el margen de entradas y páginas. Usa Roboto Mono para el cuerpo a 16 px y Pixelify Sans para títulos, con H1 de hasta 48 px, H2 de 32 px, H3 de 24 px y H4 de 20 px. |
| [bitacora-xp-escenario.css](../assets/librerias/css/bitacora-xp-escenario.css) | Páginas jugables. Contiene Canvas, aviso de orientación, ventanas narrativas, etiquetas y HUD. Las reglas de entrada táctil adaptan la interfaz HTML. Phaser dibuja la cruceta y los botones del Canvas. |
| [bitacora-xp-diario.css](../assets/librerias/css/bitacora-xp-diario.css) | Se carga después de escenario. El selector `#bitacora-xp-lectura[data-diario]` delimita el marco, las pestañas, las tarjetas, el progreso y el desplazamiento del libro. |
| [nav.css](../assets/templates/navs/nav.css) y [footer.css](../assets/templates/footers/footer.css) | Ajustes de los desplegables de cabecera y las listas de widgets. Sus includes encolan estas hojas fuera de la portada. La decisión de imprimir el menú y el pie depende, por separado, de si la página es jugable. |

`css-functions.php` registra hojas mediante `wp_register_style()` y las encola en `wp_enqueue_scripts` con prioridad 5. Bootstrap 5 aporta el grid, flexbox y las utilidades responsive. Bootstrap Icons aporta los iconos. Las fuentes se cargan desde Google Fonts como dependencia de los estilos generales. En las páginas jugables, la hoja del diario depende de la del escenario. Las hojas locales del juego usan `filemtime()` para versionar sus cambios. [Registro de estilos](../assets/includes/css-functions.php)

**Ejemplo para editar el diario.** PHP genera en un único recorrido los botones a partir del catálogo de pestañas y, en un segundo recorrido, sus paneles asociados. Los ID y atributos ARIA vinculan ambos. Las clases de Bootstrap distribuyen las columnas y administran la selección. JavaScript clona la plantilla al disponer del catálogo, rellena los contadores y activa el modo `data-diario` en el diálogo compartido. Para ajustar el marco o el lomo se trabaja en la hoja del diario. Para ajustar la estructura de las pestañas se trabaja en la plantilla del escenario. [Plantilla compartida](../template-parts/escenario.php)

## Módulos y dependencias

Los enlaces llevan al código de cada módulo. La última columna reproduce las dependencias directas de `wp_enqueue_script()` omitiendo el prefijo común `bitacora-xp-`. WordPress resuelve estas dependencias antes de imprimir cada script. Las llamadas que ocurren después, como abrir el diario desde el HUD, también se indican en la columna de responsabilidad.

| Módulo | Responsabilidad e interfaz | Dependencias directas |
| --- | --- | --- |
| [rest](../assets/librerias/js/bitacora-xp-rest.js) | `BitacoraXPData` obtiene hitos, páginas, NPC y archivos de audio de WordPress. | Ninguna |
| [descubrimientos](../assets/librerias/js/bitacora-xp-descubrimientos.js) | `BitacoraXPDescubrimientos` consulta la API PHP por catálogo, mundo o código. | Ninguna |
| [carga-inicial](../assets/librerias/js/bitacora-xp-carga-inicial.js) | `BitacoraXPCargaInicial.iniciar()` comparte una promesa. `estado` conserva los dos catálogos y los errores por origen. | rest, descubrimientos |
| [escenario](../assets/librerias/js/bitacora-xp-escenario.js) | Crea el juego y la escena, resuelve movimiento, colisiones y proximidad, y notifica el mundo activo. La instancia de Phaser es privada. | phaser, lectura, etiquetas, audio |
| [etiquetas](../assets/librerias/js/bitacora-xp-etiquetas.js) | `BitacoraXPEtiquetas.mostrar` enlaza hitos con objetos Tiled y devuelve la función para retirar su capa HTML si se creó. | rest, dompurify, gsap |
| [lectura](../assets/librerias/js/bitacora-xp-lectura.js) | `BitacoraXPLectura` dirige las interacciones, el cierre, el diario y el paso de un hito a su reflexión. | rest, descubrimientos, dompurify, gsap, dialogo, diario, audio |
| [dialogo](../assets/librerias/js/bitacora-xp-dialogo.js) | `BitacoraXPDialogo` presenta y recorre los párrafos del cuadro inferior. Expone `abrir`, `avanzar`, `cerrar`, `cancelar` y `estado`. | typed, gsap, dompurify, audio |
| [diario](../assets/librerias/js/bitacora-xp-diario.js) | `BitacoraXPDiario.leer` construye o reutiliza el libro. `registrar` guarda el código encontrado y actualiza los paneles. | descubrimientos, bootstrap, audio |
| [controles](../assets/librerias/js/bitacora-xp-controles.js) | Conecta los botones HTML con lectura y audio. Comunica el modo táctil o teclado mediante `data-entrada` y gestiona el aviso de orientación. | audio |
| [audio](../assets/librerias/js/bitacora-xp-audio.js) | `BitacoraXPAudio` selecciona la música, reproduce el efecto compartido y conserva el volumen y el silencio del HUD. | rest, howler |

Bootstrap 5 y los dos clientes de datos se encolan en el tema. En las páginas jugables se añaden la precarga, el juego, los lectores, el HUD, el audio y sus librerías. Los archivos JavaScript locales se versionan con `filemtime()`. PHP inserta tres objetos antes de sus respectivos consumidores mediante `wp_add_inline_script(..., 'before')`.

- `BitacoraXPConfig` proporciona a `rest` las URL de entradas, páginas y categorías mediante `rest_url()`.
- `BitacoraXPExtrasConfig` proporciona a `descubrimientos` la ruta de la API PHP.
- `BitacoraXPEscenario` proporciona a `escenario` el catálogo de mapas, enlaces y sprites. PHP construye las asignaciones de sprites a partir de `asignaciones_objetos.csv`.

El registro completo de scripts está en [js-functions.php](../assets/includes/js-functions.php).

## Dos orígenes de datos

**WordPress REST y SCF.** Las entradas representan los 14 hitos previstos, seis de GachaVault, cinco de SINAPSIS y tres de Entre Versos. El cliente transforma `slug` en `codigo`, el extracto en `sesion` y `fecha_entrada` en una fecha normalizada. Conserva `queHice` y `queAprendi` para vistas distintas. Para un NPC, busca su `npc_id` en `acf.dialogos_npc` de la página `mundo-{mundo}`. Para audio, consulta `audio-del-juego` solicitando `id,acf` y toma las URL HTTP(S) de los cuatro campos musicales y de `sfx_interaccion`.

**API PHP/MySQL.** El servicio `/api-bitacora/lista_descubrimientos.php` entrega `total` y `descubrimientos`. El cliente comprueba el origen de la URL, el estado HTTP y la forma de la respuesta. El diario y la lectura utilizan el catálogo completo. El acceso a MySQL ocurre en el servidor.

Cada cliente construye la URL con sus parámetros y guarda la promesa en su propia caché. Así, dos consumidores que solicitan la misma URL comparten la descarga. Un fallo de petición elimina esa entrada para permitir otro intento. La precarga usa `Promise.allSettled` para conservar el resultado disponible si falla la otra fuente. DOMPurify interviene al presentar los datos. La modal permite párrafos, listas y énfasis. Las etiquetas extraen texto del extracto y el diálogo conserva los límites de párrafo del HTML y escribe texto literal.

## Escenarios, coordenadas e interacción

Phaser utiliza un Canvas lógico de 1440 × 900 con `Scale.FIT` y centrado. Los valores `x` e `y` de Tiled pertenecen al mundo. Tras redimensionar, un píxel del mundo puede ocupar una fracción o un múltiplo de un píxel CSS. Por eso las etiquetas se sitúan como porcentajes dentro del rectángulo visible del Canvas y el HUD se ajusta con `getBoundingClientRect()`. La cruceta y A/B pertenecen a un contenedor de Phaser con escala compensada para que sus zonas táctiles sigan siendo utilizables.

`update` toma WASD, flechas o cruceta, normaliza la diagonal y resuelve el desplazamiento por cada eje. Los objetos interactivos y la capa `colisiones` delimitan el paso. Una lectura abierta, el aviso de orientación o un escenario inerte bloquean el movimiento. El teclado requiere foco en el escenario. En táctil se guarda cada dedo por separado, por lo que sostener una dirección y pulsar A son acciones independientes.

Al pisar una salida se leen `destino` y `spawn_destino` de Tiled. `mostrarMapa` reemplaza el grupo de objetos, sitúa a Vicente y actualiza HUD, etiquetas y música. El historial conserva mundo y punto de entrada para los botones Atrás y Adelante. E, Enter y A utilizan la misma búsqueda de proximidad. Si hay un objetivo, Phaser entrega `capa`, `objeto.name` y `mundo` a `BitacoraXPLectura.interactuar`.

## De un hito a su reflexión

1. El nombre Tiled de un hito coincide con el código de la entrada. Lectura busca el registro, sanea `queHice` con DOMPurify y presenta «¿Qué hice?» en el `<dialog>` nativo. GSAP anima la entrada y la salida. Dentro del relato, la rueda actualiza un destino de `scrollTop` limitado al desborde real. Cerrar el hito cancela el desplazamiento pendiente.
2. Al terminar la salida, lectura cierra la modal y entrega `queAprendi` al cuadro inferior. Un número de turno impide que una consulta antigua sustituya el contenido de otra apertura. Los NPC y descubrimientos entran directamente al cuadro inferior. Un descubrimiento se registra cuando se presenta el texto obtenido.
3. El cuadro pasa por `closed → opening → typing → waiting`. Typed.js escribe un párrafo cada vez. E, Enter o el botón de avance completan el párrafo si está escribiéndose. En `waiting`, la siguiente pulsación inicia la transición GSAP al párrafo siguiente o termina la lectura. El texto completo se anuncia al finalizar el párrafo.
4. Escape y el botón de cierre llevan a `closing`. Al finalizar, el controlador destruye la escritura, desconecta el observador, retira los listeners de la sesión y devuelve el foco al escenario. `cancelar` realiza la limpieza inmediata cuando se sustituye el mundo. Las aperturas y cierres del cuadro publican `bitacora:dialogo-abierto` y `bitacora:dialogo-cerrado`.

Las etiquetas de mapa tienen su propia animación GSAP escalonada sobre el rótulo hijo. El ancla mantiene las coordenadas. Al retirar la capa se cancela la animación y se desconecta su listener de tamaño.

## Diario y preferencias locales

J y el botón del HUD llaman a `BitacoraXPLectura.abrirDiario()`. Lectura solicita el libro a `BitacoraXPDiario.leer` y Bootstrap Tabs activa el panel. La plantilla aporta tres paneles de mundo y «Progreso total». El diario combina el catálogo con un conjunto de códigos encontrados, actualiza contador y barra desde las mismas filas y presenta el detalle de los encontrados mediante `<details>`. Las tarjetas pendientes muestran el texto genérico.

| Clave de localStorage | Propietario | Contenido |
| --- | --- | --- |
| `bitacora_xp_progreso_v1` | Diario | Códigos de descubrimientos encontrados |
| `bitacora_xp_mandos_tactiles` | Controles | Preferencia explícita de teclado o mandos táctiles |
| `bitacora_xp_audio_v1` | Audio | Volumen maestro y silencio |

## Música y efecto de interacción

`cambiarMundo(slug)` conserva el último mundo solicitado. Cuando termina la consulta REST, audio selecciona la URL que corresponde a ese mundo. Howler.js carga la pista HTML5 en bucle e intenta reproducirla. Si el navegador exige un gesto, el módulo observa teclado, puntero y tacto mientras espera la confirmación de `play`. `unlock` y los gestos pueden reintentar la misma voz. `playerror` conserva la pista para otro intento y `loaderror` identifica el recurso que falló y lo libera.

Al cambiar de mundo, `fade` sube el nivel local de la pista entrante a uno y baja el de la saliente a cero durante 1500 ms. La salida se descarga al finalizar si todavía corresponde a esa transición. El módulo aplica el volumen maestro de Howler antes del primer intento de reproducción. El valor inicial es 30 % y una preferencia válida guardada tiene prioridad. El silencio se conserva por separado. El HUD se sincroniza al recibir `bitacora:preferencias-audio`.

`interaccion()` reutiliza un efecto Web Audio con un nivel local de 0,75 respecto del maestro. Los módulos narrativos lo llaman al confirmar una acción. Si el efecto o el contexto todavía no están preparados, ese gesto se descarta. Desbloquear el audio permite que suene la música o la siguiente interacción válida.
