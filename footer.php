<?php
/**
 * Cierra #page y ejecuta wp_footer(), también en los mundos que cargan scripts al pie.
 * Fuera de los escenarios delega los widgets y créditos en template-footer.php.
 *
 * @link https://developer.wordpress.org/themes/basics/template-files/#template-partials
 *
 * @package bitacora_xp_theme
 */

?>

	<?php
	if ( ! bitacora_xp_mundo_actual() ) {
		get_template_part( 'assets/templates/footers/template-footer' );
	}
	?>
</div><!-- #page -->

<?php wp_footer(); ?>

</body>
</html>
