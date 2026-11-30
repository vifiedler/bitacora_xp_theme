<?php
/**
 * Portada de Plaza Central. Delega el contenido jugable en content-front-page.
 *
 * @package bitacora_xp_theme
 */

get_header();
?>

<main id="primary" class="site-main">
	<?php get_template_part( 'template-parts/content', 'front-page' ); ?>
</main>

<?php get_footer(); ?>
