<?php
/**
 * Abre el documento y #page. Normaliza el HTML de wp_head() antes de imprimirlo.
 * En las páginas ajenas al juego incorpora los menús de escritorio y móvil.
 *
 * @link https://developer.wordpress.org/themes/basics/template-files/#template-partials
 *
 * @package bitacora_xp_theme
 */

?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1<?php echo bitacora_xp_mundo_actual() ? ', viewport-fit=cover' : ''; ?>">
	<link rel="profile" href="https://gmpg.org/xfn/11">

	<?php
	ob_start();
	wp_head();
	echo bitacora_xp_theme_html5_tags( ob_get_clean() ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- HTML generado por wp_head().
	?>
</head>

<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<div id="page" class="site">
	<a class="skip-link screen-reader-text" href="#primary"><?php esc_html_e( 'Skip to content', 'bitacora_xp_theme' ); ?></a>

	<?php if ( ! bitacora_xp_mundo_actual() ) : ?>
	<header id="masthead" class="site-header">
		<?php get_template_part( 'assets/templates/navs/nav', 'desk' ); ?>
		<?php get_template_part( 'assets/templates/navs/nav', 'mobile' ); ?>
	</header><!-- #masthead -->
	<?php endif; ?>
