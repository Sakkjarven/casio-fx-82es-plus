/* fx-82ES PLUS web edition — progressive web app glue (no dependencies) */
(function () {
  'use strict';

  var deferredPrompt = null;
  var boundButton = null;
  var observer = null;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (window.navigator && window.navigator.standalone === true) return true;
    } catch (err) { /* ignore */ }
    return false;
  }

  var standalone = isStandalone();

  function installButton() {
    return document.getElementById('install-app');
  }

  function syncButton() {
    var btn = installButton();
    if (!btn) return;
    var available = !standalone && !!deferredPrompt;
    try {
      btn.hidden = !available;
      btn.style.display = available ? '' : 'none';
      btn.setAttribute('aria-hidden', available ? 'false' : 'true');
      if (available) btn.removeAttribute('disabled');
    } catch (err) { /* ignore */ }
  }

  function stopObserving() {
    if (observer) {
      try { observer.disconnect(); } catch (err) { /* ignore */ }
      observer = null;
    }
  }

  function bindButton() {
    var btn = installButton();
    if (!btn) return false;
    if (btn !== boundButton) {
      if (boundButton) {
        try { boundButton.removeEventListener('click', onButtonClick); } catch (err) { /* ignore */ }
      }
      btn.addEventListener('click', onButtonClick);
      boundButton = btn;
      stopObserving();
    }
    syncButton();
    return true;
  }

  function onButtonClick(event) {
    if (event && event.preventDefault) event.preventDefault();
    promptInstall();
  }

  function promptInstall() {
    var promptEvent = deferredPrompt;
    if (!promptEvent) return Promise.resolve(false);
    deferredPrompt = null;
    var choice;
    try {
      promptEvent.prompt();
      choice = promptEvent.userChoice;
    } catch (err) {
      syncButton();
      return Promise.resolve(false);
    }
    syncButton();
    if (!choice || typeof choice.then !== 'function') return Promise.resolve(false);
    return choice.then(function (result) {
      return !!(result && result.outcome === 'accepted');
    }).catch(function () {
      return false;
    });
  }

  function watchForButton() {
    if (bindButton() || typeof MutationObserver !== 'function') return;
    try {
      observer = new MutationObserver(function () {
        bindButton();
      });
      observer.observe(document.documentElement || document, { childList: true, subtree: true });
    } catch (err) { /* ignore */ }
  }

  window.FX_PWA = {
    get canInstall() { return !standalone && !!deferredPrompt; },
    promptInstall: promptInstall,
    standalone: standalone,
    isStandalone: standalone
  };

  window.addEventListener('beforeinstallprompt', function (event) {
    if (event && event.preventDefault) event.preventDefault();
    deferredPrompt = event;
    syncButton();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    standalone = true;
    try { window.FX_PWA.standalone = true; window.FX_PWA.isStandalone = true; } catch (err) { /* ignore */ }
    syncButton();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchForButton);
  } else {
    watchForButton();
  }

  if (document.querySelector('link[rel="manifest"]') &&
      (location.protocol === 'http:' || location.protocol === 'https:') &&
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function (err) {
        if (window.console && console.warn) {
          console.warn('[FX-PWA] Service worker registration failed:', err && err.message ? err.message : err);
        }
      });
    });
  }
})();
