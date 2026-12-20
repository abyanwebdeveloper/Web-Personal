<?php
/**
 * Kelola foto testimoni pelanggan.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site          = load_site();
$uploadErrors  = [];
$uploadCaption = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf('testimoni.php');
    $action = (string) ($_POST['action'] ?? '');

    /* ---------------- Upload foto ---------------- */
    if ($action === 'upload') {
        $uploadCaption = trim((string) ($_POST['caption'] ?? ''));
        $file = $_FILES['foto'] ?? null;

        if (mb_strlen($uploadCaption) > 100) {
            $uploadErrors[] = 'Caption maksimal 100 karakter.';
        }

        if (!is_array($file) || !isset($file['error']) || !is_int($file['error'])) {
            $uploadErrors[] = 'Pilih foto yang ingin diunggah.';
        } elseif ($file['error'] !== UPLOAD_ERR_OK) {
            $uploadErrors[] = match ($file['error']) {
                UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Ukuran foto melebihi batas maksimal 6 MB.',
                UPLOAD_ERR_NO_FILE => 'Pilih foto yang ingin diunggah.',
                default => 'Foto gagal diunggah. Silakan coba lagi.',
            };
        } else {
            $size = (int) ($file['size'] ?? 0);
            if ($size <= 0 || $size > 6 * 1024 * 1024) {
                $uploadErrors[] = 'Ukuran foto harus antara 1 byte dan 6 MB.';
            }

            $info = @getimagesize($file['tmp_name']);
            $typeMap = [
                IMAGETYPE_JPEG => 'jpg',
                IMAGETYPE_PNG  => 'png',
                IMAGETYPE_WEBP => 'webp',
            ];
            $ext = is_array($info) && isset($typeMap[$info[2]]) ? $typeMap[$info[2]] : null;
            if ($ext === null) {
                $uploadErrors[] = 'Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.';
            }

            if (count($uploadErrors) === 0) {
                if (!is_dir(TESTI_DIR) && !mkdir(TESTI_DIR, 0775, true) && !is_dir(TESTI_DIR)) {
                    $uploadErrors[] = 'Folder testimoni tidak dapat dibuat. Periksa izin folder assets/img.';
                } else {
                    $newName = 'sepatu-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.' . $ext;
                    $target  = TESTI_DIR . DIRECTORY_SEPARATOR . $newName;

                    if (!move_uploaded_file($file['tmp_name'], $target)) {
                        $uploadErrors[] = 'Foto gagal disimpan ke folder testimoni.';
                    } else {
                        @chmod($target, 0644);
                        $site['testimonials'][$newName] = mb_substr($uploadCaption, 0, 100);
                        if (!save_site($site)) {
                            @unlink($target);
                            $uploadErrors[] = 'Data testimoni gagal disimpan. Periksa izin tulis folder data.';
                        } else {
                            flash('success', 'Foto testimoni berhasil diunggah dan langsung tampil di halaman depan.');
                            redirect('testimoni.php');
                        }
                    }
                }
            }
        }
    }

    /* ---------------- Ubah caption ---------------- */
    if ($action === 'caption') {
        $fileName = basename((string) ($_POST['file'] ?? ''));
        $caption  = trim((string) ($_POST['caption'] ?? ''));

        if (!in_array($fileName, testimonial_files(), true)) {
            flash('error', 'Foto testimoni tidak ditemukan.');
            redirect('testimoni.php');
        }
        if (mb_strlen($caption) > 100) {
            flash('error', 'Caption maksimal 100 karakter.');
            redirect('testimoni.php');
        }

        $site['testimonials'][$fileName] = $caption;
        if (save_site($site)) {
            flash('success', 'Caption foto berhasil diperbarui.');
        } else {
            flash('error', 'Caption gagal disimpan.');
        }
        redirect('testimoni.php');
    }

    /* ---------------- Hapus foto ---------------- */
    if ($action === 'delete') {
        $fileName = basename((string) ($_POST['file'] ?? ''));

        if (!in_array($fileName, testimonial_files(), true)) {
            flash('error', 'Foto testimoni tidak ditemukan.');
            redirect('testimoni.php');
        }

        $path = TESTI_DIR . DIRECTORY_SEPARATOR . $fileName;
        if (@unlink($path)) {
            unset($site['testimonials'][$fileName]);
            save_site($site);
            flash('success', 'Foto testimoni berhasil dihapus.');
        } else {
            flash('error', 'Foto gagal dihapus. Periksa izin folder assets/img/testimoni.');
        }
        redirect('testimoni.php');
    }

    // Aksi upload yang gagal validasi harus tetap merender halaman
    // agar pesan kesalahan ($uploadErrors) terlihat oleh pengguna.
    if ($action !== 'upload') {
        redirect('testimoni.php');
    }
}

$files     = testimonial_files();
$fileCount = count($files);
$totalSize = 0;
foreach ($files as $f) {
    $totalSize += (int) @filesize(TESTI_DIR . DIRECTORY_SEPARATOR . $f);
}
$slotCount = max(3, (int) (ceil($fileCount / 3) * 3));

$pageTitle   = 'Testimoni';
$pageEyebrow = 'Konten website';
$activeNav   = 'testimoni';

require __DIR__ . '/partials/header.php';
?>

<div class="page-intro">
    <p>Unggah foto sepatu pelanggan setelah dicuci. Foto akan tampil di bagian testimoni halaman depan.</p>
    <span class="pill pill--info"><?= $fileCount ?> foto · <?= $fileCount > 0 ? e(format_bytes($totalSize)) : '0 KB' ?></span>
</div>

<div class="testi-admin-grid">

    <section class="card form-card">
        <div class="card-head">
            <div>
                <h2 class="card-title">Tambah foto</h2>
                <p class="card-subtitle">JPG, PNG, atau WebP · maks. 6 MB per foto.</p>
            </div>
        </div>

        <?php if (count($uploadErrors) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Foto belum berhasil diunggah:</strong>
            <ul>
                <?php foreach ($uploadErrors as $err): ?>
                <li><?= e($err) ?></li>
                <?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <form method="post" action="testimoni.php" enctype="multipart/form-data" class="form" id="uploadForm">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="upload">

            <div class="field">
                <label for="foto">Foto sepatu</label>
                <label class="dropzone" for="foto" id="dropzone">
                    <input type="file" id="foto" name="foto" class="dropzone-input"
                        accept="image/jpeg,image/png,image/webp" data-preview-target="uploadPreview" required>
                    <span class="dropzone-empty" data-dropzone-empty>
                        <span class="dropzone-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
                                stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 16V4M7 9l5-5 5 5"/>
                                <path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>
                            </svg>
                        </span>
                        <strong>Pilih foto</strong>
                        <span>atau seret &amp; lepas di sini</span>
                    </span>
                    <img class="dropzone-preview" id="uploadPreview" alt="Pratinjau foto yang dipilih" hidden>
                    <span class="dropzone-change" aria-hidden="true">Ganti foto</span>
                </label>
            </div>

            <div class="field">
                <label for="caption">Caption <span class="optional">(opsional)</span></label>
                <input type="text" id="caption" name="caption" value="<?= e($uploadCaption) ?>" maxlength="100"
                    placeholder="Contoh: Deep Clean sepatu putih">
                <span class="hint">Maks. 100 karakter. Kosongkan jika tidak perlu caption.</span>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary btn-block">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 16V4M7 9l5-5 5 5"/>
                        <path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>
                    </svg>
                    Upload foto
                </button>
            </div>
        </form>

        <div class="tip-box">
            <strong>Tips:</strong> gunakan foto dengan pencahayaan terang dan rasio tegak (4:5)
            agar tampilan polaroid di halaman depan tetap rapi. Halaman depan menampilkan
            <?= $slotCount ?> slot foto (kelipatan 3).
        </div>
    </section>

    <section class="card">
        <div class="card-head">
            <div>
                <h2 class="card-title">Galeri testimoni</h2>
                <p class="card-subtitle">Ubah caption atau hapus foto kapan saja.</p>
            </div>
        </div>

        <?php if ($fileCount === 0): ?>
        <div class="empty-state">
            <span class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7"
                    stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <path d="M21 15l-5-5L5 21"/>
                </svg>
            </span>
            <h3>Belum ada foto testimoni</h3>
            <p>Halaman depan saat ini menampilkan <?= $slotCount ?> slot kosong. Unggah foto pertama di formulir samping.</p>
        </div>
        <?php else: ?>
        <div class="photo-grid">
            <?php $n = 0; foreach ($files as $file):
                $n++;
                $caption = testimonial_caption($site, $file);
                $url     = '../assets/img/testimoni/' . rawurlencode($file);
                $inputId = 'cap-' . $n;
            ?>
            <article class="photo-card">
                <div class="photo-frame">
                    <img src="<?= e($url) ?>" alt="<?= e($caption !== '' ? $caption : 'Foto testimoni') ?>" loading="lazy">
                    <span class="photo-badge"><?= e(strtoupper(pathinfo($file, PATHINFO_EXTENSION))) ?></span>
                </div>
                <div class="photo-body">
                    <form method="post" action="testimoni.php" class="caption-form">
                        <?= csrf_field() ?>
                        <input type="hidden" name="action" value="caption">
                        <input type="hidden" name="file" value="<?= e($file) ?>">
                        <label class="sr-only" for="<?= e($inputId) ?>">Caption foto</label>
                        <input type="text" id="<?= e($inputId) ?>" name="caption" value="<?= e($caption) ?>"
                            maxlength="100" placeholder="Tulis caption…">
                        <button type="submit" class="icon-btn icon-btn--save" title="Simpan caption"
                            aria-label="Simpan caption untuk <?= e($file) ?>">
                            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M5 12l5 5L20 7"/>
                            </svg>
                        </button>
                    </form>
                    <div class="photo-meta">
                        <span class="photo-file" title="<?= e($file) ?>"><?= e($file) ?></span>
                        <form method="post" action="testimoni.php"
                            data-confirm="Hapus foto ini dari testimoni? Tindakan ini tidak dapat dibatalkan.">
                            <?= csrf_field() ?>
                            <input type="hidden" name="action" value="delete">
                            <input type="hidden" name="file" value="<?= e($file) ?>">
                            <button type="submit" class="text-btn text-btn--danger">Hapus</button>
                        </form>
                    </div>
                </div>
            </article>
            <?php endforeach; ?>
        </div>
        <?php endif; ?>
    </section>

</div>

<?php require __DIR__ . '/partials/footer.php'; ?>
