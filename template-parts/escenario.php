<?php
/**
 * Estructura HTML compartida por los cuatro módulos de mundo. $args['mundo'] identifica
 * el mapa inicial de Phaser. El dialog de lectura reúne hitos, libro y cuadro inferior.
 * El diario clona el elemento template al recibir el catálogo de descubrimientos.
 *
 * @package bitacora_xp_theme
 */
$mapas = bitacora_xp_mapas();
?>
<h1 id="bitacora-xp-mundo" class="screen-reader-text"><?php echo esc_html( $mapas[ $args['mundo'] ]['nombre'] ); ?></h1>
<div id="bitacora-xp-escenario" class="container-fluid mx-auto p-0 overflow-hidden" tabindex="0" role="region" aria-labelledby="bitacora-xp-mundo" aria-describedby="bitacora-xp-controles" data-mundo="<?php echo esc_attr( $args['mundo'] ); ?>"></div>
<?php get_template_part( 'template-parts/controles' ); ?>
<?php get_template_part( 'template-parts/bienvenida' ); ?>
<dialog id="bitacora-xp-lectura" class="rounded p-3" aria-labelledby="bitacora-xp-titulo">
	<form id="bitacora-xp-cierre" method="dialog" class="float-end">
		<button type="button" class="btn-close" aria-label="<?php esc_attr_e( 'Cerrar', 'bitacora_xp_theme' ); ?>"><span class="cierre-narrativo">B · Cerrar</span><span class="cierre-diario">Cerrar</span></button>
	</form>
	<h2 id="bitacora-xp-titulo" class="h4 me-5 d-none"><?php echo get_the_title();?></h2>
	<header class="diario-cabecera align-items-center" hidden>
		<i class="bi bi-book flex-shrink-0" aria-hidden="true"></i>
		<h2 id="diario-encabezado" class="flex-grow-1 mb-0">Diario de descubrimientos</h2>
	</header>
	<div class="contenido-lectura" aria-live="polite"></div>
	<section id="bitacora-xp-dialogo" hidden aria-labelledby="bitacora-xp-hablante">
		<div class="d-flex align-items-start justify-content-between gap-2">
			<h2 id="bitacora-xp-hablante" class="mb-0">
				<span class="dialogo-identidad d-block text-uppercase"><span class="dialogo-nombre"></span> / <span class="dialogo-mundo"></span></span>
				<span class="dialogo-titulo" hidden></span>
			</h2>
			<p class="dialogo-contador text-nowrap mb-0" aria-live="polite" hidden></p>
		</div>
		<div class="dialogo-parrafos d-grid text-break">
			<p class="dialogo-texto mb-0" aria-hidden="true"></p>
		</div>
		<p class="dialogo-anuncio visually-hidden" role="status" aria-atomic="true"></p>
		<button type="button" class="dialogo-avance btn align-self-end mt-auto" data-atajo="E / Enter" title="E / Enter"><span class="marca-tactil">A · </span><span class="dialogo-accion"></span> <span aria-hidden="true">→</span></button>
	</section>
</dialog>
<dialog id="bitacora-xp-orientacion" class="text-center" aria-labelledby="bitacora-xp-girar">
	<i class="bi bi-phone-landscape" aria-hidden="true"></i>
	<i class="bi bi-arrow-clockwise" aria-hidden="true"></i>
	<h2 id="bitacora-xp-girar" tabindex="-1" autofocus>Gira tu dispositivo para jugar</h2>
	<button type="button" class="btn pantalla-completa" hidden>Pantalla completa</button>
</dialog>
<template id="bitacora-xp-plantilla-diario">
    <?php
    $pestanas = array(
        'gachavault'   => 'GachaVault',
        'sinapsis'     => 'SINAPSIS',
        'entre-versos' => 'Entre Versos',
        'total'        => 'Progreso total',
    );

    $pestana_inicial = 'gachavault';
    ?>
    <div class="diario-interior row g-0 flex-nowrap flex-column flex-lg-row">
        <nav class="diario-indice col-12 col-lg-3" aria-label="Índice del diario">
            <div class="nav nav-tabs d-grid d-lg-flex flex-column" role="tablist" aria-orientation="vertical" aria-label="Progreso de exploración">
                <?php foreach ( $pestanas as $slug => $nombre ) : ?>
                    <?php $activa = ( $pestana_inicial === $slug ); ?>
                    <button
                        type="button"
                        class="nav-link px-2<?php echo $activa ? ' active' : ''; ?>"
                        id="tab-<?php echo esc_attr( $slug ); ?>"
                        role="tab"
                        data-bs-toggle="tab"
                        data-bs-target="#diario-<?php echo esc_attr( $slug ); ?>"
                        aria-controls="diario-<?php echo esc_attr( $slug ); ?>"
                        aria-selected="<?php echo $activa ? 'true' : 'false'; ?>"
                        tabindex="<?php echo $activa ? '0' : '-1'; ?>"
                    ><?php echo esc_html( $nombre ); ?></button>
                <?php endforeach; ?>
            </div>
        </nav>

        <div class="diario-contenido tab-content col">
            <?php foreach ( $pestanas as $slug => $nombre ) : ?>
                <section
                    class="tab-pane<?php echo $pestana_inicial === $slug ? ' active show' : ''; ?>"
                    id="diario-<?php echo esc_attr( $slug ); ?>"
                    role="tabpanel"
                    aria-labelledby="tab-<?php echo esc_attr( $slug ); ?>"
                    data-mundo="<?php echo esc_attr( $slug ); ?>"
                >
                    <h3 class="diario-titulo-panel mb-3"><?php echo esc_html( $nombre ); ?></h3>
                    <div class="diario-contadores d-flex justify-content-between align-items-center gap-2 mb-3">
                        <p class="mb-0"></p>
                        <output class="fw-bold text-nowrap" for="diario-progreso-<?php echo esc_attr( $slug ); ?>" aria-label="Porcentaje de descubrimientos"></output>
                    </div>
                    <div
                        id="diario-progreso-<?php echo esc_attr( $slug ); ?>"
                        class="progress mb-3"
                        role="progressbar"
                        aria-label="Exploración de <?php echo esc_attr( $nombre ); ?>"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow="0"
                    >
                        <div class="progress-bar bg-success"></div>
                    </div>
                    <section class="diario-listas" tabindex="0"
                        aria-label="Lista de descubrimientos: <?php echo esc_attr( $nombre ); ?>"></section>
                </section>
            <?php endforeach; ?>
        </div>
    </div>
</template>
