/* First-party privacy state must not depend on optional advertising libraries. */
(() => {
  const key = 'tekoto-cookie-choice-v2';
  function get() {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      if (value && typeof value.analytics === 'boolean' && typeof value.marketing === 'boolean') return value;
    } catch {}
    return {analytics:false, marketing:false, at:null};
  }
  function set(value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    return get();
  }
  window.TekoToPrivacy = {get, set};
})();
