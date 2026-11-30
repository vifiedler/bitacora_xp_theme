<?php
/**
 * Carga centralizada de los recursos propios de Bitácora XP.
 * functions.php incluye este archivo para incorporar el catálogo de mapas y los hooks
 * de recursos, menús y widgets. Cada include registra sus propios callbacks.
 * @package bitacora_xp_theme
 */
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once get_template_directory() . '/assets/includes/mapas-functions.php';
require_once get_template_directory() . '/assets/includes/css-functions.php';
require_once get_template_directory() . '/assets/includes/js-functions.php';
require_once get_template_directory() . '/assets/includes/menu-functions.php';
require_once get_template_directory() . '/assets/includes/widgets-functions.php';
