/* ═══════════════════════════════════════════════════
   NotaLux — auth.js
   Login, signup, password strength, validation
═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ─── HELPERS ─── */

  // Base API URL (change if deployed elsewhere)
  const API = '';

  // Show/hide alert
  function showAlert(id, message, type = 'error') {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.className = `auth-alert ${type}`;
  }

  function hideAlert(id) {
    const el = document.getElementById(id);
    if (el) el.className = 'auth-alert hidden';
  }

  // Set field error
  function setError(id, msg) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
  }

  function clearErrors() {
    document.querySelectorAll('.field-error').forEach(e => e.textContent = '');
  }

  // Show/hide button spinner
  function setLoading(btn, loading) {
    const text = btn.querySelector('.btn-text');
    const spinner = btn.querySelector('.btn-spinner');
    if (loading) {
      btn.disabled = true;
      if (text) text.classList.add('hidden');
      if (spinner) spinner.classList.remove('hidden');
    } else {
      btn.disabled = false;
      if (text) text.classList.remove('hidden');
      if (spinner) spinner.classList.add('hidden');
    }
  }

  // Save auth token
  function saveToken(token, user) {
    localStorage.setItem('notalux_token', token);
    localStorage.setItem('notalux_user', JSON.stringify(user));
  }

  /* ─── PASSWORD VISIBILITY TOGGLE ─── */
  const toggleBtn = document.getElementById('toggle-pw');
  const pwInput = document.getElementById('password');

  if (toggleBtn && pwInput) {
    toggleBtn.addEventListener('click', function () {
      if (pwInput.type === 'password') {
        pwInput.type = 'text';
        toggleBtn.textContent = '🙈';
      } else {
        pwInput.type = 'password';
        toggleBtn.textContent = '👁';
      }
    });
  }

  /* ─── PASSWORD STRENGTH METER (signup page) ─── */
  const strengthBar = document.getElementById('strength-bar');
  const strengthLabel = document.getElementById('strength-label');

  if (pwInput && strengthBar) {
    pwInput.addEventListener('input', function () {
      const val = pwInput.value;
      const score = getStrengthScore(val);
      const classes = ['', 'weak', 'fair', 'good', 'strong'];
      const labels  = ['', 'Weak', 'Fair', 'Good', 'Strong'];
      strengthBar.className = 'strength-bar ' + (classes[score] || '');
      if (strengthLabel) strengthLabel.textContent = val.length ? labels[score] : '';
    });
  }

  function getStrengthScore(pw) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return score;
  }

  /* ─── LOGIN FORM ─── */
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      clearErrors();
      hideAlert('auth-alert');

      const email    = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const loginBtn = document.getElementById('login-btn');

      // Basic validation
      let valid = true;
      if (!email) { setError('email-error', 'Email is required.'); valid = false; }
      if (!password) { setError('password-error', 'Password is required.'); valid = false; }
      if (!valid) return;

      setLoading(loginBtn, true);

      try {
        const res = await fetch(`${API}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();

        if (res.ok && data.token) {
          saveToken(data.token, data.user);
          showAlert('auth-alert', '✓ Signing you in…', 'success');
          setTimeout(() => { window.location.href = 'sticky-notes.html'; }, 700);
        } else {
          showAlert('auth-alert', data.error || 'Invalid email or password.', 'error');
          setLoading(loginBtn, false);
        }
      } catch (err) {
        showAlert('auth-alert', 'Could not connect to server. Please try again.', 'error');
        setLoading(loginBtn, false);
      }
    });
  }

  /* ─── SIGNUP FORM ─── */
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      clearErrors();
      hideAlert('auth-alert');

      const name     = document.getElementById('name').value.trim();
      const email    = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const confirm  = document.getElementById('confirm-password').value;
      const btn      = document.getElementById('signup-btn');

      // Validation
      let valid = true;
      if (!name)     { setError('name-error', 'Name is required.'); valid = false; }
      if (!email)    { setError('email-error', 'Email is required.'); valid = false; }
      if (!password) { setError('password-error', 'Password is required.'); valid = false; }
      if (password && password.length < 8) {
        setError('password-error', 'Password must be at least 8 characters.'); valid = false;
      }
      if (password !== confirm) {
        setError('confirm-error', 'Passwords do not match.'); valid = false;
      }
      if (!valid) return;

      setLoading(btn, true);

      try {
        const res = await fetch(`${API}/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });

        const data = await res.json();

        if (res.ok && data.token) {
          saveToken(data.token, data.user);
          showAlert('auth-alert', '✓ Account created! Redirecting…', 'success');
          setTimeout(() => { window.location.href = 'sticky-notes.html'; }, 900);
        } else {
          showAlert('auth-alert', data.error || 'Could not create account.', 'error');
          setLoading(btn, false);
        }
      } catch (err) {
        showAlert('auth-alert', 'Could not connect to server. Please try again.', 'error');
        setLoading(btn, false);
      }
    });
  }

  /* ─── REDIRECT ALREADY-LOGGED-IN USERS ─── */
  const token = localStorage.getItem('notalux_token');
  if (token) {
    const path = window.location.pathname;
    if (path.includes('login.html') || path.includes('signup.html')) {
      window.location.href = 'sticky-notes.html';
    }
  }

})();
