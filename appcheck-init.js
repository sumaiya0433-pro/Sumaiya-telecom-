/* v218: Firebase App Check (reCAPTCHA v3). Off when window.SUMAIYA_RECAPTCHA_SITE_KEY is empty. */
(function () {
  function start() {
    try {
      const key = window.SUMAIYA_RECAPTCHA_SITE_KEY;
      if (!key || !window.firebase || !firebase.appCheck) return;
      firebase.appCheck().activate(key, true);
    } catch (e) { console.warn('App Check init failed', e); }
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
