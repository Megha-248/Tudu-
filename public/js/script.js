/* ═══════════════════════════════════════════════════
   NotaLux — script.js
   Splash screen, navbar, home page interactions
═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ─── SPLASH SCREEN ─── */
  const splash = document.getElementById('splash-screen');
  const mainSite = document.getElementById('main-site');
  const splashText = document.getElementById('splash-text');
  const splashCursor = document.getElementById('splash-cursor');

  if (splash && mainSite) {
    const APP_NAME = 'TUDU';
    let charIndex = 0;

    // Type the app name letter by letter
    function typeNextChar() {
      if (charIndex < APP_NAME.length) {
        splashText.textContent += APP_NAME[charIndex];
        charIndex++;
        setTimeout(typeNextChar, 120);
      } else {
        // Name fully typed — wait then fade out
        setTimeout(fadeOutSplash, 1800);
      }
    }

    function fadeOutSplash() {
      splash.classList.add('fade-out');
      mainSite.classList.remove('hidden');
      // Remove splash from DOM after transition
      setTimeout(() => {
        splash.remove();
        // Animate hero elements in
        animateHeroElements();
      }, 850);
    }

    // Start typing after short delay
    setTimeout(typeNextChar, 400);
  }

  /* ─── ANIMATE HERO ELEMENTS ─── */
  function animateHeroElements() {
    const elements = document.querySelectorAll('.hero-eyebrow, .hero-title, .hero-subtitle, .hero-actions');
    elements.forEach((el, i) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(18px)';
      el.style.transition = `opacity 0.6s ease ${i * 0.12}s, transform 0.6s ease ${i * 0.12}s`;
      // Force reflow
      el.offsetHeight;
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
  }

  /* ─── NAVBAR HAMBURGER ─── */
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.getElementById('nav-links');

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', function () {
      navLinks.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', navLinks.classList.contains('open'));
    });

    // Close on outside click
    document.addEventListener('click', function (e) {
      if (!hamburger.contains(e.target) && !navLinks.contains(e.target)) {
        navLinks.classList.remove('open');
      }
    });
  }

  /* ─── SCROLL: NAVBAR SHADOW ─── */
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 20) {
        navbar.style.boxShadow = '0 2px 20px rgba(46,46,46,0.08)';
      } else {
        navbar.style.boxShadow = 'none';
      }
    }, { passive: true });
  }

  /* ─── FEATURE CARDS — SCROLL REVEAL ─── */
  function revealOnScroll() {
    const cards = document.querySelectorAll('.feature-card, .stat-card');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    cards.forEach((card) => {
      card.style.opacity = '0';
      observer.observe(card);
    });
  }

  // Run after DOM ready
  document.addEventListener('DOMContentLoaded', revealOnScroll);

  /* ─── REDIRECT LOGGED-IN USERS ─── */
  // If on splash/home page and already logged in, offer dashboard link
  const token = localStorage.getItem('notalux_token');
  if (token && window.location.pathname.endsWith('index.html') || 
      token && window.location.pathname === '/') {
    // Add a subtle "Go to Dashboard" prompt for returning users
    // (non-intrusive — they can still browse the marketing page)
  }

})();
