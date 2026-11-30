<?php
/**
 * HUD compartido por los cuatro mundos. Busca la página publicada «controles» por slug
 * y lee sus etiquetas SCF mediante get_field(). Los textos de respaldo permiten
 * renderizar los controles cuando falta un campo. El controlador JS enlaza sus botones por ID.
 */
$pagina = get_page_by_path( 'controles', OBJECT, array( 'page' ) );
$textos = array(
	'titulo_movimiento'          => 'Controles',
	'descripcion_movimiento'     => 'Camina hasta una salida para cambiar de mapa.',
	'etiqueta_movimiento'        => 'WASD / Flechas',
	'etiqueta_interactuar'       => 'E / Enter',
	'etiqueta_diario'            => 'Abrir diario de descubrimiento',
	'etiqueta_cerrar'            => 'Escape',
	'etiqueta_ocultar_controles' => 'Ocultar controles',
	'titulo_audio'               => 'Audio',
	'descripcion_audio'          => 'Opciones de audio',
	'etiqueta_volumen'           => 'Volumen',
	'etiqueta_silenciar'         => 'Silenciar',
	'etiqueta_activar_audio'     => 'Activar audio',
);
if ( $pagina && 'publish' === $pagina->post_status && function_exists( 'get_field' ) ) {
	foreach ( array_keys( $textos ) as $campo ) {
		$valor = get_field( $campo, $pagina->ID );
		if ( is_string( $valor ) && '' !== trim( wp_strip_all_tags( $valor ) ) ) {
			$textos[ $campo ] = $valor;
		}
	}
}
// Las primeras versiones de la página guardaban la tecla en esta etiqueta.
if ( 'J' === strtoupper( trim( $textos['etiqueta_diario'] ) ) ) {
	$textos['etiqueta_diario'] = 'Abrir diario de descubrimiento';
}
?>
<div id="bitacora-xp-hud" class="position-fixed pe-none z-2" hidden>
    <div class="hud-superior position-absolute d-flex flex-row-reverse flex-wrap align-items-start gap-2 z-1">
        <aside id="bitacora-xp-panel-controles" class="hud-caja position-static order-last me-auto" aria-labelledby="bitacora-xp-titulo-movimiento">
            <div class="hud-titulo-controles d-flex align-items-center justify-content-between gap-1">
                <h2 id="bitacora-xp-titulo-movimiento"><?php echo esc_html( $textos['titulo_movimiento'] ); ?></h2>
                <button type="button" id="bitacora-xp-alternar-controles" aria-controls="bitacora-xp-controles"
                    aria-expanded="true"
                    aria-label="<?php echo esc_attr( $textos['etiqueta_ocultar_controles'] ); ?>"><?php echo esc_html( 'Ocultar controles' === $textos['etiqueta_ocultar_controles'] ? 'Ocultar' : $textos['etiqueta_ocultar_controles'] ); ?></button>
            </div>
            <div id="bitacora-xp-controles" class="text-start">
                <p class="visually-hidden"><?php echo esc_html( $textos['descripcion_movimiento'] ); ?></p>
                <div data-instrucciones="teclado">
                    <p class="row g-0 align-items-center m-0 py-0 lh-sm"><span
                            class="col-6 d-flex flex-nowrap text-nowrap align-items-center hud-movimiento"><?php foreach ( array_filter( array_map( 'trim', explode( '/', $textos['etiqueta_movimiento'] ) ) ) as $teclas ) : ?>
                            <kbd><?php if ( 'flechas' === strtolower( $teclas ) ) : ?><span
                                    aria-hidden="true">↑↓←→</span><span
                                    class="visually-hidden"><?php echo esc_html( $teclas ); ?></span><?php else : ?><?php echo esc_html( $teclas ); ?><?php endif; ?></kbd>
                            <?php endforeach; ?></span> <span class="col">Mover</span></p>
                    <p class="row g-0 align-items-center m-0 py-0 lh-sm"><span
                            class="col-6"><kbd><?php echo esc_html( $textos['etiqueta_interactuar'] ); ?></kbd></span> <span
                            class="col">Interactuar</span></p>
                    <p class="row g-0 align-items-center m-0 py-0 lh-sm"><span class="col-6"><kbd
                                id="bitacora-xp-tecla-diario"></kbd></span> <span
                            class="col"><?php if ( 'Abrir diario de descubrimiento' === $textos['etiqueta_diario'] ) : ?><span
                                aria-hidden="true">Diario</span><span
                                class="visually-hidden"><?php echo esc_html( $textos['etiqueta_diario'] ); ?></span><?php else : ?><?php echo esc_html( $textos['etiqueta_diario'] ); ?><?php endif; ?></span>
                    </p>
                    <p class="row g-0 align-items-center m-0 py-0 lh-sm"><span
                            class="col-6"><kbd><?php echo esc_html( $textos['etiqueta_cerrar'] ); ?></kbd></span> <span
                            class="col">Cerrar</span></p>
                </div>
                <div data-instrucciones="tactil" hidden>
                    <?php foreach ( array( 'Cruceta' => 'Mover', 'A' => 'Interactuar y avanzar', 'B' => 'Cerrar', 'Diario' => 'Abrir diario' ) as $control => $accion ) : ?>
                    <p class="row g-0 align-items-center m-0 py-0 lh-sm"><span
                            class="col-6"><strong><?php echo esc_html( $control ); ?></strong></span> <span
                            class="col"><?php echo esc_html( $accion ); ?></span></p>
                    <?php endforeach; ?>
                </div>
                <button type="button" id="bitacora-xp-alternar-mandos" aria-pressed="false" hidden>Mandos táctiles</button>
            </div>
        </aside>
        <div class="hud-navegacion d-flex flex-column gap-2">
            <nav class="hud-barra hud-caja position-static flex-shrink-0" aria-label="Navegación del escenario">
                <div class="row g-0">
                    <div class="col-4">
                        <a id="bitacora-xp-inicio" class="w-100 h-100 d-flex flex-wrap align-items-center justify-content-center gap-1 py-2 px-0 text-nowrap"
                            href="<?php echo esc_url( bitacora_xp_enlace_mapa( 'plaza-central' ) ); ?>">
                            <i class="bi bi-house-fill" aria-hidden="true"></i> Inicio
                        </a>
                    </div>
                    <div class="col-4">
                        <button type="button" id="bitacora-xp-abrir-diario" aria-label="Abrir diario de descubrimiento"
                            class="w-100 h-100 d-flex flex-wrap align-items-center justify-content-center gap-1 py-2 px-0 text-nowrap">
                            <i class="bi bi-book" aria-hidden="true"></i> Diario
                        </button>
                    </div>
                    <div class="col-4">
                        <button type="button" id="bitacora-xp-alternar-audio" aria-expanded="false" aria-controls="bitacora-xp-audio"
                            class="w-100 h-100 d-flex flex-wrap align-items-center justify-content-center gap-1 py-2 px-0 text-nowrap">
                            <i class="bi bi-volume-up-fill" aria-hidden="true"></i> Audio
                        </button>
                    </div>
                    <div class="col-12">
                        <button type="button" id="bitacora-xp-acerca" class="w-100 py-1 px-0"
                            aria-haspopup="dialog" aria-controls="bitacora-xp-bienvenida">Acerca de</button>
                    </div>
                    <div class="col-12">
                        <button type="button" id="bitacora-xp-agradecimientos" class="w-100 py-1 px-0"
                            aria-haspopup="dialog" aria-controls="bitacora-xp-bienvenida">Agradecimientos</button>
                    </div>
                </div>
            </nav>
            <section id="bitacora-xp-audio" class="hud-caja position-static p-2 d-none overflow-y-auto pe-auto" aria-labelledby="bitacora-xp-titulo-audio">
                <h2 id="bitacora-xp-titulo-audio"><?php echo esc_html( $textos['titulo_audio'] ); ?></h2>
                <p class="mb-1"><?php echo esc_html( $textos['descripcion_audio'] ); ?></p>
                <div class="d-flex justify-content-between align-items-center gap-2">
                    <label for="bitacora-xp-volumen"><?php echo esc_html( $textos['etiqueta_volumen'] ); ?></label>
                    <output for="bitacora-xp-volumen" aria-live="off">10 %</output>
                </div>
                <input id="bitacora-xp-volumen" class="w-100" type="range" min="0" max="100" step="1" value="30">
                <button type="button" id="bitacora-xp-silencio" class="px-2" aria-pressed="false"
                    data-reactivar="<?php echo esc_attr( $textos['etiqueta_activar_audio'] ); ?>">
                    <i class="bi bi-volume-up-fill" aria-hidden="true"></i>
                    <span><?php echo esc_html( $textos['etiqueta_silenciar'] ); ?></span>
                </button>
            </section>
        </div>
    </div>
    <p id="bitacora-xp-ubicacion" class="hud-caja m-0" aria-hidden="true"></p>
    <p id="bitacora-xp-interaccion" class="hud-caja m-0" hidden><kbd>E / Enter</kbd><strong
            class="marca-tactil">A</strong> Interactuar</p>
</div>