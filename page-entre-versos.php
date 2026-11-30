<?php
/**
 * Template Name: Entre Versos
 *
 * Plantilla de mundo. Envuelve content-page-entre-versos con la cabecera y el pie del tema.
 */
get_header();
?>
<main id="primary" class="site-main">
	<?php get_template_part( 'template-parts/content-page', 'entre-versos' ); ?>
</main>
<?php get_footer(); ?>
