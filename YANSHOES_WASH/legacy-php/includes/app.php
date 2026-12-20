<?php
/**
 * YANSHOES_WASH – fungsi bersama untuk website publik & admin.
 */

declare(strict_types=1);

date_default_timezone_set('Asia/Jakarta');

define('APP_ROOT', dirname(__DIR__));
define('DATA_DIR', APP_ROOT . DIRECTORY_SEPARATOR . 'data');
define('SITE_FILE', DATA_DIR . DIRECTORY_SEPARATOR . 'site.json');
define('ADMIN_FILE', DATA_DIR . DIRECTORY_SEPARATOR . 'admin.json');
define('ORDER_FILE', DATA_DIR . DIRECTORY_SEPARATOR . 'orders.json');
define('IMG_DIR', APP_ROOT . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'img');
define('TESTI_DIR', IMG_DIR . DIRECTORY_SEPARATOR . 'testimoni');
define('DEFAULT_LOGO', 'assets/img/logo.jpeg');

/** Data bawaan jika data/site.json belum ada. */
function default_site(): array
{
    return [
        'brand'      => 'YANSHOES_WASH',
        'subtitle'   => 'Cuci Sepatu Pribadi',
        'whatsapp'   => '',
        'logo'       => DEFAULT_LOGO,
        'services'   => [
            [
                'id'    => 'simple',
                'name'  => 'Simple Clean',
                'price' => 10000,
                'desc'  => 'Pembersihan ringan untuk sepatu yang hanya perlu dirapikan dan disegarkan.',
            ],
            [
                'id'    => 'deep',
                'name'  => 'Deep Clean',
                'price' => 12000,
                'desc'  => 'Pembersihan lebih menyeluruh untuk sepatu yang kotor dan butuh perawatan lebih.',
            ],
        ],
        'testimonials' => [],
    ];
}

function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function rupiah(int $n): string
{
    return 'Rp ' . number_format($n, 0, ',', '.');
}

function slugify(string $text): string
{
    $text = strtolower(trim($text));
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
    $text = trim($text, '-');
    return $text !== '' ? $text : 'layanan';
}

/** Rapikan nomor WA Indonesia: 0812... / 812... / +62 812... -> 62812... */
function normalize_whatsapp(string $raw): string
{
    $digits = preg_replace('/\D+/', '', $raw) ?? '';
    if ($digits === '') {
        return '';
    }
    if (str_starts_with($digits, '0')) {
        $digits = '62' . substr($digits, 1);
    } elseif (str_starts_with($digits, '8')) {
        $digits = '62' . $digits;
    }
    return $digits;
}

/**
 * Baca data situs dari data/site.json lalu normalkan.
 */
function load_site(): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }

    $defaults = default_site();
    $data = [];
    if (is_file(SITE_FILE)) {
        $raw = file_get_contents(SITE_FILE);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $data = $decoded;
        }
    }

    $site = array_merge($defaults, $data);

    $site['brand']    = trim((string) $site['brand']) !== '' ? trim((string) $site['brand']) : $defaults['brand'];
    $site['subtitle'] = trim((string) $site['subtitle']) !== '' ? trim((string) $site['subtitle']) : $defaults['subtitle'];
    $site['whatsapp'] = normalize_whatsapp((string) $site['whatsapp']);

    $logo = ltrim((string) $site['logo'], '/');
    if ($logo === '' || !is_file(APP_ROOT . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $logo))) {
        $logo = $defaults['logo'];
    }
    $site['logo'] = $logo;

    $services = is_array($site['services']) ? $site['services'] : [];
    $clean = [];
    foreach ($services as $s) {
        if (!is_array($s)) {
            continue;
        }
        $name = trim((string) ($s['name'] ?? ''));
        if ($name === '') {
            continue;
        }
        $id = slugify((string) ($s['id'] ?? $name));
        $clean[] = [
            'id'    => $id,
            'name'  => $name,
            'price' => max(0, (int) ($s['price'] ?? 0)),
            'desc'  => trim((string) ($s['desc'] ?? '')),
        ];
    }
    $site['services'] = $clean;

    $testimonials = is_array($site['testimonials']) ? $site['testimonials'] : [];
    $site['testimonials'] = [];
    foreach ($testimonials as $file => $caption) {
        $file = basename((string) $file);
        if ($file !== '') {
            $site['testimonials'][$file] = trim((string) $caption);
        }
    }

    $cache = $site;
    return $cache;
}

function save_site(array $site): bool
{
    if (!is_dir(DATA_DIR) && !mkdir(DATA_DIR, 0775, true) && !is_dir(DATA_DIR)) {
        return false;
    }
    $json = json_encode($site, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    return file_put_contents(SITE_FILE, $json . PHP_EOL, LOCK_EX) !== false;
}

/* --------------------------------------------------------------------------
 * Transaksi & struk pembayaran
 * ----------------------------------------------------------------------- */

/** Daftar transaksi (terbaru lebih dulu). */
function load_orders(): array
{
    if (!is_file(ORDER_FILE)) {
        return [];
    }

    $raw = file_get_contents(ORDER_FILE);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($decoded)) {
        return [];
    }
    $rows = isset($decoded['orders']) && is_array($decoded['orders']) ? $decoded['orders'] : $decoded;

    $orders = [];
    foreach ($rows as $o) {
        if (!is_array($o) || empty($o['id']) || empty($o['created_at'])) {
            continue;
        }
        $items = [];
        foreach ((is_array($o['items'] ?? null) ? $o['items'] : []) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $name = trim((string) ($item['name'] ?? ''));
            $qty  = (int) ($item['qty'] ?? 0);
            $price = (int) ($item['price'] ?? 0);
            if ($name === '' || $qty < 1 || $price < 0) {
                continue;
            }
            $items[] = ['name' => $name, 'price' => $price, 'qty' => $qty];
        }
        if (count($items) === 0) {
            continue;
        }
        $orders[] = [
            'id'         => (string) $o['id'],
            'created_at' => (string) $o['created_at'],
            'customer'   => trim((string) ($o['customer'] ?? '')),
            'phone'      => (string) ($o['phone'] ?? ''),
            'items'      => $items,
            'total'      => (int) ($o['total'] ?? 0),
            'method'     => (string) ($o['method'] ?? 'Tunai'),
            'paid'       => (int) ($o['paid'] ?? 0),
            'change'     => (int) ($o['change'] ?? 0),
            'note'       => trim((string) ($o['note'] ?? '')),
            'cashier'    => (string) ($o['cashier'] ?? 'admin'),
        ];
    }

    usort($orders, static fn(array $a, array $b): int => strcmp($b['created_at'], $a['created_at']));
    return $orders;
}

function save_orders(array $orders): bool
{
    if (!is_dir(DATA_DIR) && !mkdir(DATA_DIR, 0775, true) && !is_dir(DATA_DIR)) {
        return false;
    }
    $payload = ['orders' => array_values($orders)];
    $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    return file_put_contents(ORDER_FILE, $json . PHP_EOL, LOCK_EX) !== false;
}

/** Nomor struk berurutan per hari: INV-YYYYMMDD-0001. */
function next_order_id(array $orders): string
{
    $prefix = 'INV-' . date('Ymd') . '-';
    $max = 0;
    foreach ($orders as $o) {
        $id = (string) ($o['id'] ?? '');
        if (str_starts_with($id, $prefix)) {
            $max = max($max, (int) substr($id, strlen($prefix)));
        }
    }
    return $prefix . str_pad((string) ($max + 1), 4, '0', STR_PAD_LEFT);
}

function find_order(array $orders, string $id): ?array
{
    foreach ($orders as $o) {
        if ($o['id'] === $id) {
            return $o;
        }
    }
    return null;
}

function order_total(array $order): int
{
    $total = 0;
    foreach ($order['items'] as $item) {
        $total += (int) $item['price'] * (int) $item['qty'];
    }
    return $total;
}

/** "2026-12-19 10:30:00" -> "Sabtu, 19 Desember 2026". */
function tanggal_indonesia(string $datetime): string
{
    $ts = strtotime($datetime) ?: time();
    $hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    $bulan = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return $hari[(int) date('w', $ts)] . ', ' . date('j', $ts) . ' ' . $bulan[(int) date('n', $ts)] . ' ' . date('Y', $ts);
}

/** Daftar file foto testimoni yang benar-benar ada di folder. */
function testimonial_files(): array
{
    if (!is_dir(TESTI_DIR)) {
        return [];
    }
    $files = [];
    foreach (scandir(TESTI_DIR) ?: [] as $file) {
        if ($file === '' || $file[0] === '.') {
            continue;
        }
        if (preg_match('/\.(jpe?g|png|webp)$/i', $file) && is_file(TESTI_DIR . DIRECTORY_SEPARATOR . $file)) {
            $files[] = $file;
        }
    }
    natcasesort($files);
    return array_values($files);
}

function testimonial_caption(array $site, string $file): string
{
    if (array_key_exists($file, $site['testimonials'])) {
        return (string) $site['testimonials'][$file];
    }
    $caption = preg_replace('/[_\-]+/', ' ', pathinfo($file, PATHINFO_FILENAME)) ?? '';
    $caption = trim($caption);
    // Nama file acak / angka saja jangan dijadikan caption.
    if ($caption === '' || preg_match('/^\d+$/', $caption) || preg_match('/^[0-9a-f]{8,}$/i', $caption)) {
        return '';
    }
    return $caption;
}

function format_bytes(int $bytes): string
{
    if ($bytes >= 1048576) {
        return number_format($bytes / 1048576, 1, ',', '.') . ' MB';
    }
    return number_format($bytes / 1024, 0, ',', '.') . ' KB';
}
