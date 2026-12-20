<?php
/**
 * Router untuk server pengembangan PHP bawaan:
 *   php -S localhost:8000 router.php
 *
 * Tugasnya hanya memblokir akses langsung ke folder data/ (di hosting Apache
 * hal ini sudah ditangani oleh data/.htaccess).
 */

declare(strict_types=1);

$path = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/');

// Folder data, partial, include, serta file internal tidak boleh diakses langsung.
if (
    preg_match('#^/data(/|$)#i', $path)
    || preg_match('#(^|/)\.#', $path)
    || preg_match('#^/(includes|admin/partials)(/|$)#i', $path)
    || preg_match('#^/(router\.php|admin/bootstrap\.php)$#i', $path)
) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo '403 Forbidden';
    return true;
}

return false;
