<?php
/**
 * Header panel admin.
 * Variabel yang dipakai: $pageTitle, $pageEyebrow, $activeNav, $site (opsional).
 */

$pageTitle   = $pageTitle ?? 'Dashboard';
$pageEyebrow = $pageEyebrow ?? 'Panel Admin';
$activeNav   = $activeNav ?? '';

if (!isset($site) || !is_array($site)) {
    $site = load_site();
}

$adminName = current_admin_name();
$flashes   = take_flashes();

$navItems = [
    'dashboard' => [
        'label' => 'Dashboard',
        'href'  => 'index.php',
        'icon'  => '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    ],
    'layanan' => [
        'label' => 'Layanan & Harga',
        'href'  => 'layanan.php',
        'icon'  => '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    ],
    'testimoni' => [
        'label' => 'Testimoni',
        'href'  => 'testimoni.php',
        'icon'  => '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    ],
    'struk' => [
        'label' => 'Struk & Pembayaran',
        'href'  => 'struk.php',
        'icon'  => '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    ],
    'pengaturan' => [
        'label' => 'Pengaturan',
        'href'  => 'pengaturan.php',
        'icon'  => '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h7M15 18h5"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>',
    ],
];

$logoUrl = '../' . ltrim($site['logo'], '/');
$avatar  = strtoupper(mb_substr($adminName, 0, 1));
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title><?= e($pageTitle) ?> · Admin <?= e($site['brand']) ?></title>
    <link rel="icon" href="<?= e($logoUrl) ?>">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="assets/admin.css?v=<?= e(@filemtime(__DIR__ . '/../assets/admin.css') ?: '1') ?>">
</head>

<body class="admin-body">

    <a class="skip-link" href="#konten">Lewati ke konten</a>

    <div class="admin-shell">

        <!-- SIDEBAR -->
        <aside class="sidebar" id="sidebar" aria-label="Navigasi admin">
            <div class="sidebar-brand">
                <a href="index.php" class="sidebar-logo" aria-label="Dashboard <?= e($site['brand']) ?>">
                    <img src="<?= e($logoUrl) ?>" alt="" width="48" height="48">
                </a>
                <div class="sidebar-brand-text">
                    <span class="sidebar-name"><?= e($site['brand']) ?></span>
                    <span class="sidebar-role">Panel Admin</span>
                </div>
                <button type="button" class="sidebar-close" id="sidebarClose" aria-label="Tutup menu">×</button>
            </div>

            <nav class="sidebar-nav" aria-label="Menu utama">
                <span class="nav-label">Menu</span>
                <?php foreach ($navItems as $key => $item): ?>
                <a class="nav-item<?= $activeNav === $key ? ' is-active' : '' ?>"
                    href="<?= e($item['href']) ?>"<?= $activeNav === $key ? ' aria-current="page"' : '' ?>>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <?= $item['icon'] ?>
                    </svg>
                    <span><?= e($item['label']) ?></span>
                    <?php if ($key === 'layanan'): ?>
                    <span class="nav-badge"><?= count($site['services']) ?></span>
                    <?php elseif ($key === 'testimoni'): ?>
                    <span class="nav-badge"><?= count(testimonial_files()) ?></span>
                    <?php elseif ($key === 'struk' && count(load_orders()) > 0): ?>
                    <span class="nav-badge"><?= count(load_orders()) ?></span>
                    <?php endif; ?>
                </a>
                <?php endforeach; ?>
            </nav>

            <div class="sidebar-foot">
                <a class="side-link" href="../index.php" target="_blank" rel="noopener">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M14 4h6v6M20 4l-9 9M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>
                    </svg>
                    <span>Lihat website</span>
                </a>
                <form method="post" action="logout.php" class="logout-form">
                    <?= csrf_field() ?>
                    <button type="submit" class="side-link side-link--danger">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>
                        </svg>
                        <span>Keluar</span>
                    </button>
                </form>
            </div>
        </aside>
        <div class="sidebar-backdrop" id="sidebarBackdrop" hidden></div>

        <!-- KONTEN -->
        <div class="admin-main">

            <header class="admin-topbar">
                <button type="button" class="menu-toggle" id="menuToggle" aria-label="Buka menu"
                    aria-controls="sidebar" aria-expanded="false">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" aria-hidden="true">
                        <path d="M4 7h16M4 12h16M4 17h16"/>
                    </svg>
                </button>

                <div class="topbar-title">
                    <span class="topbar-eyebrow"><?= e($pageEyebrow) ?></span>
                    <h1><?= e($pageTitle) ?></h1>
                </div>

                <div class="topbar-user" title="<?= e($adminName) ?>">
                    <span class="avatar" aria-hidden="true"><?= e($avatar) ?></span>
                    <span class="topbar-username"><?= e($adminName) ?></span>
                </div>
            </header>

            <main class="admin-content" id="konten">

                <?php if (count($flashes) > 0): ?>
                <div class="flash-stack" aria-live="polite">
                    <?php foreach ($flashes as $f):
                        $type = in_array($f['type'] ?? '', ['success', 'error', 'info'], true) ? $f['type'] : 'info';
                    ?>
                    <div class="flash flash--<?= e($type) ?>" role="<?= $type === 'error' ? 'alert' : 'status' ?>">
                        <span class="flash-dot" aria-hidden="true"></span>
                        <p><?= e($f['message'] ?? '') ?></p>
                        <button type="button" class="flash-close" aria-label="Tutup pesan">×</button>
                    </div>
                    <?php endforeach; ?>
                </div>
                <?php endif; ?>
