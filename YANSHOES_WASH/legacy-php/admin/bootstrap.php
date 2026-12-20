<?php
/**
 * Bootstrap panel admin: session, autentikasi, CSRF, flash message.
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/app.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    session_name('yanshoes_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');

/* --------------------------------------------------------------------------
 * Redirect & flash
 * ----------------------------------------------------------------------- */

function redirect(string $to): never
{
    header('Location: ' . $to);
    exit;
}

function flash(string $type, string $message): void
{
    $_SESSION['flash'][] = ['type' => $type, 'message' => $message];
}

function take_flashes(): array
{
    $flashes = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    return is_array($flashes) ? $flashes : [];
}

/* --------------------------------------------------------------------------
 * CSRF
 * ----------------------------------------------------------------------- */

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function verify_csrf(?string $token = null): bool
{
    if ($token === null) {
        $token = $_POST['csrf_token'] ?? '';
    }
    return is_string($token) && $token !== '' && hash_equals(csrf_token(), $token);
}

function require_csrf(string $redirectTo): void
{
    if (!verify_csrf()) {
        flash('error', 'Sesi keamanan tidak valid. Silakan coba lagi.');
        redirect($redirectTo);
    }
}

/* --------------------------------------------------------------------------
 * Akun admin
 * ----------------------------------------------------------------------- */

function default_admin(): array
{
    return [
        'username'      => 'admin',
        'password_hash' => password_hash('admin123', PASSWORD_DEFAULT),
    ];
}

function load_admin(): array
{
    $fallback = default_admin();
    if (!is_file(ADMIN_FILE)) {
        save_admin($fallback);
        return $fallback;
    }

    $raw = file_get_contents(ADMIN_FILE);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($data) || empty($data['username']) || empty($data['password_hash'])) {
        return $fallback;
    }

    return [
        'username'      => (string) $data['username'],
        'password_hash' => (string) $data['password_hash'],
    ];
}

function save_admin(array $admin): bool
{
    if (!is_dir(DATA_DIR) && !mkdir(DATA_DIR, 0775, true) && !is_dir(DATA_DIR)) {
        return false;
    }
    $json = json_encode($admin, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return $json !== false && file_put_contents(ADMIN_FILE, $json . PHP_EOL, LOCK_EX) !== false;
}

/** Apakah akun masih memakai password bawaan admin123? */
function is_default_password(?array $admin = null): bool
{
    $admin ??= load_admin();
    return password_verify('admin123', $admin['password_hash']);
}

/* --------------------------------------------------------------------------
 * Login / logout
 * ----------------------------------------------------------------------- */

function is_admin_logged_in(): bool
{
    if (empty($_SESSION['admin_user'])) {
        return false;
    }
    // Sesi kedaluwarsa setelah 4 jam tidak aktif.
    $last = (int) ($_SESSION['admin_last_activity'] ?? 0);
    if ($last > 0 && time() - $last > 4 * 60 * 60) {
        unset($_SESSION['admin_user'], $_SESSION['admin_last_activity']);
        return false;
    }
    $_SESSION['admin_last_activity'] = time();
    return true;
}

function current_admin_name(): string
{
    return (string) ($_SESSION['admin_user'] ?? 'admin');
}

function login_admin(string $username, string $password): bool
{
    $admin = load_admin();
    if (!hash_equals($admin['username'], $username) || !password_verify($password, $admin['password_hash'])) {
        return false;
    }

    session_regenerate_id(true);
    $_SESSION['admin_user'] = $admin['username'];
    $_SESSION['admin_last_activity'] = time();
    unset($_SESSION['login_failures'], $_SESSION['login_locked_until']);
    return true;
}

function logout_admin(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires'  => time() - 42000,
            'path'     => $params['path'],
            'domain'   => $params['domain'],
            'secure'   => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }
    session_destroy();
}

function require_login(): void
{
    if (!is_admin_logged_in()) {
        flash('error', 'Silakan masuk terlebih dahulu untuk membuka halaman admin.');
        redirect('login.php');
    }
}

function login_locked_until(): int
{
    return (int) ($_SESSION['login_locked_until'] ?? 0);
}

/** Catat percobaan login gagal. Kunci 60 detik setelah 5 kali gagal. */
function register_login_failure(): void
{
    $attempts = (int) ($_SESSION['login_failures'] ?? 0) + 1;
    if ($attempts >= 5) {
        $_SESSION['login_failures'] = 0;
        $_SESSION['login_locked_until'] = time() + 60;
        return;
    }
    $_SESSION['login_failures'] = $attempts;
}
