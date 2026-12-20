            </main>

            <footer class="admin-footer">
                <span>&copy; <?= date('Y') ?> <?= e($site['brand']) ?> · Panel Admin</span>
                <a href="../index.php" target="_blank" rel="noopener">Buka halaman depan &rarr;</a>
            </footer>

        </div><!-- /admin-main -->
    </div><!-- /admin-shell -->

    <script src="assets/admin.js?v=<?= e(@filemtime(__DIR__ . '/../assets/admin.js') ?: '1') ?>"></script>
</body>

</html>
