<?php
/**
 * Template Name: GachaVault
 *
 * Plantilla de mundo. Envuelve content-page-gachavault con la cabecera y el pie del tema.
 */
get_header();
?>
<main id="primary" class="site-main">
	<?php get_template_part( 'template-parts/content-page', 'gachavault' ); ?>
</main>
<?php get_footer(); ?>
