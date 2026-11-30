<?php
/** Créditos del pie con el año localizado y el nombre del sitio. */
?>
<div class="row credits pt-3">
            <div class="col-xl-8 text-center text-xl-start mb-3 mb-xl-0">
                <!--
                Note:
                =>>> Please keep all the footer links intact. <<<=
                =>>> You can only remove the links if you buy the pro version. <<<=
                =>>> Buy the pro version, which includes a functional PHP/AJAX contact form and many additional features.: https://freebootstrap.net/template/vertex-pro-bootstrap-website-template-for-portfolio/ <<<=
                -->
                &copy;
                <?php echo esc_html( date_i18n( 'Y' ) ); ?> <?php bloginfo( 'name' ); ?>.
                Derechos Reservados. Designed with <i class="bi bi-heart-fill text-danger"></i> por <a
                    href="https://freebootstrap.net">VichoPelao</a>
            </div>
            <div
                class="col-xl-4 justify-content-start justify-content-xl-end quick-links d-flex flex-column flex-xl-row text-center text-xl-start gap-1">
                Diseño y Desarrollo por<a href="https://themewagon.com" target="_blank">Vicente Fiedler</a></div>
        </div>
