<?php
/** Registra las zonas del pie en widgets_init, selecciona el editor clásico y encola su CSS fuera de la portada. */

add_filter( 'use_widgets_block_editor', '__return_false');
function bitacora_xp_estilos_footer() {
    if ( is_front_page() ) {
        return;
    }
    $ruta = '/assets/templates/footers/footer.css';
    wp_enqueue_style( 'bitacora-xp-footer', get_template_directory_uri() . $ruta, array( 'bitacora-xp-bootstrap' ), (string) filemtime( get_template_directory() . $ruta ) );
}
add_action( 'wp_enqueue_scripts', 'bitacora_xp_estilos_footer' );

function bitacora_xp_zonas_footer(){
    register_sidebar(
        array(
            'name'          => 'Footer columna 1',
            'id'            => 'footer_1',
            'before_widget' => '<div id="%1$s" class="col-md-6 col-lg-4 mb-4 mb-lg-0 footer-theme">',
            'after_widget'  => '</div>',
            'before_title'  => '<h3 class="mb-3">',
            'after_title'   => '</h3>'
        )
    );
    register_sidebar(
        array(
            'name'          => 'Footer columna 2',
            'id'            => 'footer_2',
            'before_widget' => '<div id="%1$s" class="col-md-4 mb-5 mb-lg-0">',
            'after_widget'  => '</div>',
            'before_title'  => '<h3 class="mb-3">',
            'after_title'   => '</h3>'
        )
    );
    register_sidebar(
        array(
            'name'          => 'Footer columna 3',
            'id'            => 'footer_3',
            'before_widget' => '<div id="%1$s" class="col-md-6 col-lg-4 mb-4 mb-lg-0 footer-theme">',
            'after_widget'  => '</div>',
            'before_title'  => '<h3 class="mb-3">',
            'after_title'   => '</h3>'
        )
    );
    register_sidebar(
        array(
            'name'          => 'Footer columna 4',
            'id'            => 'footer_4',
            'before_widget' => '<div id="%1$s" class="col-md-6 col-lg-4 mb-4 mb-lg-0 quick-contact footer-theme">',
            'after_widget'  => '</div>',
            'before_title'  => '<h3 class="mb-3">',
            'after_title'   => '</h3>'
        )
    );
    register_sidebar(
        array(
            'name'          => 'Footer columna 5',
            'id'            => 'footer_5',
            'before_widget' => '<div id="%1$s" class="col-md-5">',
            'after_widget'  => '</div>',
            'before_title'  => '<h3 class="mb-3">',
            'after_title'   => '</h3>'
        )
    );
}
add_action('widgets_init', 'bitacora_xp_zonas_footer');
