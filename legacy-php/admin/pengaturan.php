<?php
/**
 * Pengaturan toko: identitas, WhatsApp, logo, dan akun admin.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site   = load_site();
$admin  = load_admin();
$errors = [
    'identity' => [],
    'logo'     => [],
    'account'  => [],
];

$identity = [
    'brand'    => $site['brand'],
    'subtitle' => $site['subtitle'],
    'whatsapp' => $site['whatsapp'],
];
$account = [
    'username' => $admin['username'],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf('pengaturan.php');
    $action = (string) ($_POST['action'] ?? '');

    /* ---------------- Identitas toko ---------------- */
    if ($action === 'save_identity') {
        $identity = [
            'brand'    => trim((string) ($_POST['brand'] ?? '')),
            'subtitle' => trim((string) ($_POST['subtitle'] ?? '')),
            'whatsapp' => trim((string) ($_POST['whatsapp'] ?? '')),
        ];

        if (mb_strlen($identity['brand']) < 2 || mb_strlen($identity['brand']) > 40) {
            $errors['identity'][] = 'Nama toko harus 2–40 karakter.';
        }
        if (mb_strlen($identity['subtitle']) < 2 || mb_strlen($identity['subtitle']) > 60) {
            $errors['identity'][] = 'Tagline harus 2–60 karakter.';
        }

        $waNormalized = normalize_whatsapp($identity['whatsapp']);
        if ($identity['whatsapp'] !== '' && !preg_match('/^62\d{8,13}$/', $waNormalized)) {
            $errors['identity'][] = 'Nomor WhatsApp tidak valid. Gunakan format 08xx... atau 628xx... (hanya angka).';
        }

        if (count($errors['identity']) === 0) {
            $site['brand']    = $identity['brand'];
            $site['subtitle'] = $identity['subtitle'];
            $site['whatsapp'] = $waNormalized;

            if (save_site($site)) {
                flash('success', 'Identitas toko berhasil diperbarui.');
                redirect('pengaturan.php');
            }
            $errors['identity'][] = 'Pengaturan gagal disimpan. Periksa izin tulis folder data.';
        } else {
            // Tampilkan nilai terbaru di preview header tanpa menyimpan.
            $site['brand']    = $identity['brand'] !== '' ? $identity['brand'] : $site['brand'];
            $site['subtitle'] = $identity['subtitle'] !== '' ? $identity['subtitle'] : $site['subtitle'];
        }
    }

    /* ---------------- Upload logo ---------------- */
    if ($action === 'upload_logo') {
        $file = $_FILES['logo'] ?? null;

        if (!is_array($file) || !isset($file['error'])) {
            $errors['logo'][] = 'Pilih file logo yang ingin diunggah.';
        } elseif ($file['error'] === UPLOAD_ERR_NO_FILE) {
            $errors['logo'][] = 'Pilih file logo yang ingin diunggah.';
        } elseif ($file['error'] !== UPLOAD_ERR_OK) {
            $errors['logo'][] = 'Logo gagal diunggah. Pastikan ukurannya tidak lebih dari 2 MB.';
        } elseif ((int) $file['size'] <= 0 || (int) $file['size'] > 2 * 1024 * 1024) {
            $errors['logo'][] = 'Ukuran logo maksimal 2 MB.';
        } else {
            $info = @getimagesize($file['tmp_name']);
            $typeMap = [
                IMAGETYPE_JPEG => 'jpg',
                IMAGETYPE_PNG  => 'png',
                IMAGETYPE_WEBP => 'webp',
            ];
            $ext = is_array($info) && isset($typeMap[$info[2]]) ? $typeMap[$info[2]] : null;
            if ($ext === null) {
                $errors['logo'][] = 'Format logo tidak didukung. Gunakan JPG, PNG, atau WebP.';
            }

            if (count($errors['logo']) === 0) {
                if (!is_dir(IMG_DIR) && !mkdir(IMG_DIR, 0775, true) && !is_dir(IMG_DIR)) {
                    $errors['logo'][] = 'Folder gambar tidak dapat dibuat.';
                } else {
                    $newName = 'logo-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.' . $ext;
                    $target  = IMG_DIR . DIRECTORY_SEPARATOR . $newName;

                    if (!move_uploaded_file($file['tmp_name'], $target)) {
                        $errors['logo'][] = 'Logo gagal disimpan ke folder assets/img.';
                    } else {
                        @chmod($target, 0644);
                        $oldLogo = $site['logo'];
                        $site['logo'] = 'assets/img/' . $newName;

                        if (!save_site($site)) {
                            @unlink($target);
                            $errors['logo'][] = 'Pengaturan logo gagal disimpan.';
                        } else {
                            if (str_starts_with($oldLogo, 'assets/img/logo-')) {
                                $oldPath = APP_ROOT . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $oldLogo);
                                if (is_file($oldPath)) {
                                    @unlink($oldPath);
                                }
                            }
                            flash('success', 'Logo toko berhasil diperbarui.');
                            redirect('pengaturan.php');
                        }
                    }
                }
            }
        }
    }

    /* ---------------- Kembalikan logo bawaan ---------------- */
    if ($action === 'reset_logo') {
        $oldLogo = $site['logo'];
        if ($oldLogo !== DEFAULT_LOGO) {
            $site['logo'] = DEFAULT_LOGO;
            if (save_site($site)) {
                if (str_starts_with($oldLogo, 'assets/img/logo-')) {
                    $oldPath = APP_ROOT . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $oldLogo);
                    if (is_file($oldPath)) {
                        @unlink($oldPath);
                    }
                }
                flash('success', 'Logo dikembalikan ke logo bawaan.');
            } else {
                flash('error', 'Logo gagal dikembalikan.');
            }
        } else {
            flash('info', 'Logo saat ini sudah menggunakan logo bawaan.');
        }
        redirect('pengaturan.php');
    }

    /* ---------------- Akun admin ---------------- */
    if ($action === 'save_account') {
        $account = [
            'username' => trim((string) ($_POST['username'] ?? '')),
        ];
        $currentPassword = (string) ($_POST['current_password'] ?? '');
        $newPassword     = (string) ($_POST['new_password'] ?? '');
        $confirmPassword = (string) ($_POST['confirm_password'] ?? '');

        if (!preg_match('/^[A-Za-z0-9._-]{3,30}$/', $account['username'])) {
            $errors['account'][] = 'Username harus 3–30 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.';
        }
        if ($currentPassword === '') {
            $errors['account'][] = 'Masukkan password saat ini untuk menyimpan perubahan akun.';
        } elseif (!password_verify($currentPassword, $admin['password_hash'])) {
            $errors['account'][] = 'Password saat ini salah.';
        }

        if ($newPassword !== '') {
            if (strlen($newPassword) < 8) {
                $errors['account'][] = 'Password baru minimal 8 karakter.';
            } elseif (strlen($newPassword) > 72) {
                $errors['account'][] = 'Password baru maksimal 72 karakter.';
            }
            if ($newPassword !== $confirmPassword) {
                $errors['account'][] = 'Konfirmasi password baru tidak sama.';
            }
            if (password_verify($newPassword, $admin['password_hash'])) {
                $errors['account'][] = 'Password baru tidak boleh sama dengan password saat ini.';
            }
        }

        if (count($errors['account']) === 0) {
            $admin['username'] = $account['username'];
            $passwordChanged = false;
            if ($newPassword !== '') {
                $admin['password_hash'] = password_hash($newPassword, PASSWORD_DEFAULT);
                $passwordChanged = true;
            }

            if (save_admin($admin)) {
                $_SESSION['admin_user'] = $admin['username'];
                flash(
                    'success',
                    $passwordChanged
                        ? 'Username dan password admin berhasil diperbarui.'
                        : 'Username admin berhasil diperbarui.'
                );
                redirect('pengaturan.php');
            }
            $errors['account'][] = 'Akun admin gagal disimpan. Periksa izin tulis folder data.';
        }
    }
}

$isDefaultPw = is_default_password($admin);
$logoUrl    = '../' . ltrim($site['logo'], '/');
$hasCustomLogo = $site['logo'] !== DEFAULT_LOGO;

$pageTitle   = 'Pengaturan';
$pageEyebrow = 'Toko & akun';
$activeNav   = 'pengaturan';

require __DIR__ . '/partials/header.php';
?>

<div class="page-intro">
    <p>Perbarui identitas toko, nomor WhatsApp, logo, dan keamanan akun admin.</p>
    <a class="btn btn-soft btn-sm" href="../index.php" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 4h6v6M20 4l-9 9M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>
        </svg>
        Lihat website
    </a>
</div>

<div class="settings-grid">

    <!-- IDENTITAS TOKO -->
    <section class="card card--wide">
        <div class="card-head">
            <div>
                <h2 class="card-title">Identitas toko</h2>
                <p class="card-subtitle">Nama, tagline, dan kontak WhatsApp yang tampil di website.</p>
            </div>
        </div>

        <?php if (count($errors['identity']) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Periksa kembali isian berikut:</strong>
            <ul>
                <?php foreach ($errors['identity'] as $err): ?><li><?= e($err) ?></li><?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <form method="post" action="pengaturan.php" class="form" autocomplete="off">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="save_identity">

            <div class="field-row">
                <div class="field">
                    <label for="brand">Nama toko</label>
                    <input type="text" id="brand" name="brand" value="<?= e($identity['brand']) ?>" maxlength="40" required>
                    <span class="hint">Tampil di logo teks, judul halaman, dan pesan WhatsApp.</span>
                </div>
                <div class="field">
                    <label for="subtitle">Tagline</label>
                    <input type="text" id="subtitle" name="subtitle" value="<?= e($identity['subtitle']) ?>"
                        maxlength="60" required>
                    <span class="hint">Contoh: Cuci Sepatu Pribadi.</span>
                </div>
            </div>

            <div class="field">
                <label for="whatsapp">Nomor WhatsApp</label>
                <div class="input-prefix">
                    <span class="input-prefix-label" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z"/>
                        </svg>
                    </span>
                    <input type="tel" id="whatsapp" name="whatsapp" value="<?= e($identity['whatsapp']) ?>"
                        inputmode="tel" placeholder="08xxxxxxxxxx">
                </div>
                <span class="hint">
                    Tulis nomor dengan format <code>08xx...</code> atau <code>628xx...</code> (hanya angka). Nomor
                    akan dirapikan otomatis menjadi format <code>62…</code>. Kosongkan jika tombol pesan WhatsApp
                    belum ingin ditampilkan.
                </span>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7"/>
                    </svg>
                    Simpan identitas
                </button>
            </div>
        </form>
    </section>

    <!-- LOGO -->
    <section class="card">
        <div class="card-head">
            <div>
                <h2 class="card-title">Logo toko</h2>
                <p class="card-subtitle">Tampil di hero, footer, dan panel admin.</p>
            </div>
        </div>

        <?php if (count($errors['logo']) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Logo belum berhasil diunggah:</strong>
            <ul>
                <?php foreach ($errors['logo'] as $err): ?><li><?= e($err) ?></li><?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <div class="logo-preview-row">
            <div class="logo-preview logo-preview--lg">
                <img src="<?= e($logoUrl) ?>" alt="Logo saat ini" id="logoCurrentPreview" width="112" height="112">
            </div>
            <div class="logo-info">
                <strong><?= $hasCustomLogo ? 'Logo kustom' : 'Logo bawaan' ?></strong>
                <p>Gunakan gambar persegi (1:1), minimal 200 × 200 piksel, agar tidak terpotong di lingkaran logo.</p>
            </div>
        </div>

        <form method="post" action="pengaturan.php" enctype="multipart/form-data" class="form">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="upload_logo">

            <div class="field">
                <label for="logo">Ganti logo</label>
                <label class="dropzone dropzone--sm" for="logo" id="logoDropzone">
                    <input type="file" id="logo" name="logo" class="dropzone-input"
                        accept="image/jpeg,image/png,image/webp" data-preview-target="logoCurrentPreview" required>
                    <span class="dropzone-empty" data-dropzone-empty>
                        <strong>Pilih file logo</strong>
                        <span>JPG, PNG, atau WebP · maks. 2 MB</span>
                    </span>
                    <span class="dropzone-change" aria-hidden="true">Ganti logo</span>
                </label>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary btn-sm">Upload logo</button>
            </div>
        </form>

        <?php if ($hasCustomLogo): ?>
        <form method="post" action="pengaturan.php" class="logo-reset-form"
            data-confirm="Kembalikan logo ke tampilan bawaan?">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="reset_logo">
            <button type="submit" class="text-btn">Kembalikan logo bawaan</button>
        </form>
        <?php endif; ?>
    </section>

    <!-- AKUN ADMIN -->
    <section class="card" id="akun">
        <div class="card-head">
            <div>
                <h2 class="card-title">Akun admin</h2>
                <p class="card-subtitle">Ubah username atau ganti password login.</p>
            </div>
            <?php if ($isDefaultPw): ?>
            <span class="pill pill--warn">Password bawaan</span>
            <?php else: ?>
            <span class="pill pill--on">Aman</span>
            <?php endif; ?>
        </div>

        <?php if ($isDefaultPw): ?>
        <div class="notice notice--warn notice--compact">
            <span class="notice-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9"
                    stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 3l9.5 16.5h-19z"/>
                    <path d="M12 9.5v4.5"/>
                    <circle cx="12" cy="16.8" r=".6" fill="currentColor"/>
                </svg>
            </span>
            <div class="notice-body">
                <strong>Masih menggunakan password bawaan.</strong>
                <span>Segera buat password baru minimal 8 karakter.</span>
            </div>
        </div>
        <?php endif; ?>

        <?php if (count($errors['account']) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Akun belum berhasil disimpan:</strong>
            <ul>
                <?php foreach ($errors['account'] as $err): ?><li><?= e($err) ?></li><?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <form method="post" action="pengaturan.php" class="form" autocomplete="off">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="save_account">

            <div class="field">
                <label for="username">Username</label>
                <input type="text" id="username" name="username" value="<?= e($account['username']) ?>"
                    maxlength="30" required autocomplete="username">
                <span class="hint">3–30 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.</span>
            </div>

            <div class="field">
                <label for="current_password">Password saat ini</label>
                <input type="password" id="current_password" name="current_password"
                    autocomplete="current-password" required>
                <span class="hint">Wajib diisi untuk mengonfirmasi perubahan akun.</span>
            </div>

            <div class="field-row">
                <div class="field">
                    <label for="new_password">Password baru <span class="optional">(opsional)</span></label>
                    <input type="password" id="new_password" name="new_password" autocomplete="new-password"
                        minlength="8" maxlength="72" placeholder="Minimal 8 karakter">
                </div>
                <div class="field">
                    <label for="confirm_password">Ulangi password baru</label>
                    <input type="password" id="confirm_password" name="confirm_password" autocomplete="new-password"
                        minlength="8" maxlength="72" placeholder="Ketik ulang password baru">
                </div>
            </div>
            <span class="hint hint--block">Kosongkan kolom password baru jika hanya ingin mengganti username.</span>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7"/>
                    </svg>
                    Simpan akun
                </button>
            </div>
        </form>
    </section>

</div>

<?php require __DIR__ . '/partials/footer.php'; ?>
