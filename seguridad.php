<?php
// ============================================================
//  seguridad.php — sesión segura para las páginas PHP.
//
//  Se incluye ANTES de session_start() en cada página. La cookie
//  de sesión viaja solo por HTTPS en producción (y también detrás
//  de proxies que terminan TLS), es HttpOnly y SameSite=Lax.
//  En desarrollo local por HTTP se mantiene utilizable.
// ============================================================

if (!function_exists('judy_configurar_sesion_segura')) {
    function judy_configurar_sesion_segura(): void
    {
        static $configurada = false;
        if ($configurada) {
            return;
        }
        $configurada = true;

        $https = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
            || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');

        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_strict_mode', '1');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.cookie_secure', $https ? '1' : '0');
        ini_set('session.cookie_samesite', 'Lax');

        if (PHP_VERSION_ID >= 70300) {
            session_set_cookie_params([
                'lifetime' => 0,
                'path' => '/',
                'secure' => $https,
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        } else {
            session_set_cookie_params(0, '/', '', $https, true);
        }
    }
}

judy_configurar_sesion_segura();
