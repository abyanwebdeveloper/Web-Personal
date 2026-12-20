<?php
/**
 * Keluar dari panel admin (hanya via POST + CSRF).
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !verify_csrf()) {
    flash('error', 'Permintaan keluar tidak valid.');
    redirect(is_admin_logged_in() ? 'index.php' : 'login.php');
}

logout_admin();
redirect('login.php?logout=1');
