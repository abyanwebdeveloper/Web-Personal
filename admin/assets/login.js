/**
 * YANSHOES_WASH – halaman login admin (statis, diproses di browser).
 */
(function () {
    'use strict';

    var YW = window.YW;
    var form = document.getElementById('loginForm');
    var usernameInput = document.getElementById('username');
    var passwordInput = document.getElementById('password');
    var messages = document.getElementById('loginMessages');
    var submitBtn = document.getElementById('loginSubmit');
    var lockTimer = null;

    function escapeHtml(value) {
        return YW.escapeHtml(value);
    }

    function nextTarget() {
        var params = new URLSearchParams(window.location.search);
        var next = params.get('next') || '';
        // Hanya izinkan halaman di dalam folder admin.
        if (/^[a-z0-9._-]+\.html(\?.*)?$/i.test(next) && next.indexOf('login') !== 0) {
            return next;
        }
        return 'index.html';
    }

    function showAlert(type, html) {
        var el = document.createElement('div');
        el.className = 'alert alert--' + type;
        el.setAttribute('role', type === 'error' ? 'alert' : 'status');
        el.innerHTML = html;
        messages.appendChild(el);
    }

    function clearAlerts() {
        messages.innerHTML = '';
    }

    function updateLockState() {
        var seconds = YW.loginLockedSeconds();
        if (seconds > 0) {
            submitBtn.disabled = true;
            var lockEl = document.getElementById('loginLockMsg');
            if (!lockEl) {
                lockEl = document.createElement('div');
                lockEl.id = 'loginLockMsg';
                lockEl.className = 'alert alert--error';
                lockEl.setAttribute('role', 'alert');
                messages.appendChild(lockEl);
            }
            lockEl.textContent = 'Terlalu banyak percobaan gagal. Coba lagi dalam ' + seconds + ' detik.';
            if (!lockTimer) lockTimer = setInterval(updateLockState, 1000);
        } else {
            submitBtn.disabled = false;
            var existing = document.getElementById('loginLockMsg');
            if (existing) existing.remove();
            if (lockTimer) {
                clearInterval(lockTimer);
                lockTimer = null;
            }
        }
    }

    /* Tampilkan / sembunyikan password */
    document.querySelectorAll('[data-password-toggle]').forEach(function (btn) {
        var input = document.getElementById(btn.getAttribute('data-password-toggle'));
        if (!input) return;
        btn.addEventListener('click', function () {
            var show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.textContent = show ? 'Sembunyikan' : 'Lihat';
            btn.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
            input.focus();
        });
    });

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearAlerts();

        if (YW.loginLockedSeconds() > 0) {
            updateLockState();
            return;
        }

        var username = usernameInput.value.trim();
        var password = passwordInput.value;

        if (username === '' || password === '') {
            showAlert('error', escapeHtml('Username dan password wajib diisi.'));
            return;
        }

        submitBtn.disabled = true;
        YW.loginAsync(username, password).then(function (result) {
            if (result && result.ok) {
                window.location.replace(nextTarget());
                return;
            }
            submitBtn.disabled = false;
            if (YW.loginLockedSeconds() > 0) {
                clearAlerts();
                updateLockState();
            } else {
                clearAlerts();
                showAlert('error', escapeHtml((result && result.error) || 'Username atau password salah. Silakan coba lagi.'));
            }
            passwordInput.value = '';
            passwordInput.focus();
        });
    });

    YW.init({ dataBase: '../data/' }).then(function () {
        var site = YW.getSite();

        if (YW.isLoggedIn()) {
            window.location.replace(nextTarget());
            return;
        }

        var apiErr = YW.getApiError ? YW.getApiError() : '';
        if (apiErr) {
            showAlert('error', escapeHtml(apiErr));
        }

        var logoUrl = YW.resolveLogo(site.logo, '../');
        var favicon = document.getElementById('favicon');
        if (favicon) favicon.setAttribute('href', logoUrl);
        var logo = document.getElementById('loginLogo');
        if (logo) logo.src = logoUrl;

        document.title = 'Masuk Admin · ' + site.brand;
        document.getElementById('loginBrand').textContent = site.brand;
        document.getElementById('loginBrandFoot').textContent = site.brand;
        document.getElementById('loginSubtitle').textContent = site.subtitle;
        document.getElementById('loginYear').textContent = String(new Date().getFullYear());

        if (YW.isDefaultPassword()) {
            document.getElementById('loginHint').hidden = false;
        }

        var params = new URLSearchParams(window.location.search);
        if (params.has('logout')) {
            showAlert('success', 'Anda telah keluar dari panel admin.');
        }

        updateLockState();
        usernameInput.focus();
    });
})();
