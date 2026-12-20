<?php
/**
 * Kelola layanan & harga.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site      = load_site();
$errors    = [];
$form      = ['id' => '', 'name' => '', 'price' => '', 'desc' => ''];
$editIndex = null;
$maxServices = 8;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf('layanan.php');
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'delete') {
        $deleteId = trim((string) ($_POST['id'] ?? ''));
        $found    = false;

        foreach ($site['services'] as $i => $s) {
            if ($s['id'] === $deleteId) {
                unset($site['services'][$i]);
                $found = true;
                break;
            }
        }

        if ($found) {
            $site['services'] = array_values($site['services']);
            if (save_site($site)) {
                flash('success', 'Layanan berhasil dihapus.');
            } else {
                flash('error', 'Layanan gagal dihapus karena data tidak dapat disimpan.');
            }
        } else {
            flash('error', 'Layanan tidak ditemukan.');
        }
        redirect('layanan.php');
    }

    if ($action === 'save') {
        $editId = trim((string) ($_POST['id'] ?? ''));
        $form   = [
            'id'    => $editId,
            'name'  => trim((string) ($_POST['name'] ?? '')),
            'price' => trim((string) ($_POST['price'] ?? '')),
            'desc'  => trim((string) ($_POST['desc'] ?? '')),
        ];

        $name  = $form['name'];
        $desc  = $form['desc'];
        $priceDigits = preg_replace('/\D+/', '', $form['price']) ?? '';
        $price = (int) $priceDigits;

        if (mb_strlen($name) < 2 || mb_strlen($name) > 50) {
            $errors[] = 'Nama layanan harus 2–50 karakter.';
        }
        if ($priceDigits === '' || $price < 500 || $price > 100000000) {
            $errors[] = 'Harga harus berupa angka antara Rp 500 dan Rp 100.000.000.';
        }
        if (mb_strlen($desc) < 5 || mb_strlen($desc) > 300) {
            $errors[] = 'Deskripsi layanan harus 5–300 karakter.';
        }

        if ($editId !== '') {
            foreach ($site['services'] as $i => $s) {
                if ($s['id'] === $editId) {
                    $editIndex = $i;
                    break;
                }
            }
            if ($editIndex === null) {
                $errors[] = 'Layanan yang akan diedit tidak ditemukan.';
            }
        } elseif (count($site['services']) >= $maxServices) {
            $errors[] = 'Jumlah layanan sudah mencapai batas maksimal (' . $maxServices . ').';
        }

        if (count($errors) === 0) {
            if ($editIndex !== null) {
                $site['services'][$editIndex] = [
                    'id'    => $editId,
                    'name'  => $name,
                    'price' => $price,
                    'desc'  => $desc,
                ];
                $savedMsg = 'Layanan "' . $name . '" berhasil diperbarui.';
            } else {
                $base = slugify($name);
                $used = array_column($site['services'], 'id');
                $newId = $base;
                $n = 2;
                while (in_array($newId, $used, true)) {
                    $newId = $base . '-' . $n;
                    $n++;
                }
                $site['services'][] = [
                    'id'    => $newId,
                    'name'  => $name,
                    'price' => $price,
                    'desc'  => $desc,
                ];
                $savedMsg = 'Layanan "' . $name . '" berhasil ditambahkan.';
            }

            if (save_site($site)) {
                flash('success', $savedMsg);
                redirect('layanan.php');
            }
            $errors[] = 'Data gagal disimpan. Pastikan folder data dapat ditulis oleh server.';
            $form['id'] = $editIndex !== null ? $editId : '';
        }
    }
} elseif (isset($_GET['edit'])) {
    $editId = trim((string) $_GET['edit']);
    foreach ($site['services'] as $i => $s) {
        if ($s['id'] === $editId) {
            $editIndex = $i;
            $form = [
                'id'    => $s['id'],
                'name'  => $s['name'],
                'price' => (string) $s['price'],
                'desc'  => $s['desc'],
            ];
            break;
        }
    }
    if ($editIndex === null) {
        flash('error', 'Layanan yang ingin diedit tidak ditemukan.');
        redirect('layanan.php');
    }
}

$services = $site['services'];
$isEditing = $editIndex !== null;
$pageTitle   = 'Layanan & Harga';
$pageEyebrow = 'Konten website';
$activeNav   = 'layanan';

require __DIR__ . '/partials/header.php';
?>

<div class="page-intro">
    <p>Atur nama, harga, dan deskripsi layanan. Perubahan langsung tampil di halaman depan.</p>
    <a class="btn btn-soft btn-sm" href="layanan.php?new=1#form-layanan">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14"/>
        </svg>
        Layanan baru
    </a>
</div>

<div class="layanan-grid">

    <section class="card card--table">
        <div class="card-head">
            <div>
                <h2 class="card-title">Daftar layanan</h2>
                <p class="card-subtitle"><?= count($services) ?> layanan · maksimal <?= $maxServices ?> layanan.</p>
            </div>
        </div>

        <?php if (count($services) === 0): ?>
        <div class="empty-state">
            <span class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7"
                    stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/>
                    <circle cx="7.5" cy="7.5" r="1.5"/>
                </svg>
            </span>
            <h3>Belum ada layanan</h3>
            <p>Tambahkan layanan pertamamu menggunakan formulir di samping.</p>
        </div>
        <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th scope="col" class="col-no">#</th>
                        <th scope="col">Layanan</th>
                        <th scope="col">Harga</th>
                        <th scope="col" class="col-action"><span class="sr-only">Aksi</span></th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($services as $i => $s): ?>
                    <tr class="<?= $isEditing && $form['id'] === $s['id'] ? 'is-editing' : '' ?>">
                        <td class="col-no"><?= $i + 1 ?></td>
                        <td>
                            <div class="table-main"><?= e($s['name']) ?></div>
                            <div class="table-sub"><?= e($s['desc']) ?></div>
                        </td>
                        <td class="table-price"><?= rupiah((int) $s['price']) ?></td>
                        <td class="col-action">
                            <div class="row-actions">
                                <a class="icon-btn" href="layanan.php?edit=<?= e(rawurlencode($s['id'])) ?>#form-layanan"
                                    title="Edit <?= e($s['name']) ?>" aria-label="Edit <?= e($s['name']) ?>">
                                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                        stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/>
                                        <path d="M14.5 7.5l2 2"/>
                                    </svg>
                                </a>
                                <form method="post" action="layanan.php"
                                    data-confirm="Hapus layanan &quot;<?= e($s['name']) ?>&quot;? Tindakan ini tidak dapat dibatalkan.">
                                    <?= csrf_field() ?>
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="id" value="<?= e($s['id']) ?>">
                                    <button type="submit" class="icon-btn icon-btn--danger"
                                        title="Hapus <?= e($s['name']) ?>" aria-label="Hapus <?= e($s['name']) ?>">
                                        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                            stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                            <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>
                                        </svg>
                                    </button>
                                </form>
                            </div>
                        </td>
                    </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
        <?php endif; ?>
    </section>

    <section class="card form-card" id="form-layanan">
        <div class="card-head">
            <div>
                <h2 class="card-title"><?= $isEditing ? 'Edit layanan' : 'Tambah layanan' ?></h2>
                <p class="card-subtitle">
                    <?= $isEditing ? 'Perbarui detail layanan lalu simpan.' : 'Layanan baru akan langsung tampil di halaman depan.' ?>
                </p>
            </div>
            <?php if ($isEditing): ?>
            <span class="pill pill--edit">Mode edit</span>
            <?php endif; ?>
        </div>

        <?php if (count($errors) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Periksa kembali isian berikut:</strong>
            <ul>
                <?php foreach ($errors as $err): ?>
                <li><?= e($err) ?></li>
                <?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <form method="post" action="layanan.php" class="form" autocomplete="off">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="save">
            <input type="hidden" name="id" value="<?= e($form['id']) ?>">

            <div class="field">
                <label for="name">Nama layanan</label>
                <input type="text" id="name" name="name" value="<?= e($form['name']) ?>"
                    placeholder="Contoh: Deep Clean" maxlength="50" required>
                <span class="hint">2–50 karakter, tampil sebagai judul kartu harga.</span>
            </div>

            <div class="field">
                <label for="price">Harga per pasang</label>
                <div class="input-prefix">
                    <span class="input-prefix-label">Rp</span>
                    <input type="text" id="price" name="price" value="<?= e($form['price']) ?>"
                        placeholder="10.000" inputmode="numeric" data-rupiah required>
                </div>
                <span class="hint">Hanya angka. Contoh: 10.000 atau 15000.</span>
            </div>

            <div class="field">
                <label for="desc">Deskripsi</label>
                <textarea id="desc" name="desc" rows="4" maxlength="300" required
                    placeholder="Jelaskan singkat layanan ini…"><?= e($form['desc']) ?></textarea>
                <span class="hint">5–300 karakter. Jelaskan apa yang membuat layanan ini berbeda.</span>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7"/>
                    </svg>
                    <?= $isEditing ? 'Simpan perubahan' : 'Tambah layanan' ?>
                </button>
                <?php if ($isEditing): ?>
                <a class="btn btn-ghost" href="layanan.php">Batal</a>
                <?php endif; ?>
            </div>
        </form>
    </section>

</div>

<?php require __DIR__ . '/partials/footer.php'; ?>
