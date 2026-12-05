(() => {
  const form = document.getElementById('presence-form');
  const input = document.getElementById('presence-name');
  const status = document.getElementById('presence-status');
  const apply = form.querySelector('button');
  const storageKey = 'camera-visitor-token';
  let token, pending = false, edited = false;

  function visitorToken() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (/^[a-f0-9]{64}$/.test(saved)) return saved;
    } catch {}
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)),
        byte => byte.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem(storageKey, token); } catch {}
    }
    return token;
  }

  async function checkIn(name) {
    if (pending) return;
    pending = true;
    apply.disabled = true;
    try {
      const response = await fetch('/api/presence', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({token:visitorToken(), name}),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (name !== undefined && input.value.trim() === name) edited = false;
      if (!edited) input.value = data.name;
      if (name !== undefined || status.dataset.i18n !== 'renameError') {
        delete status.dataset.i18n;
        status.textContent = '';
      }
    } catch {
      if (name !== undefined) setMessage(status, 'renameError');
    } finally {
      pending = false;
      apply.disabled = false;
    }
  }

  form.onsubmit = event => {
    event.preventDefault();
    checkIn(input.value.trim());
  };
  input.oninput = () => { edited = true; };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIn(); });
  setInterval(() => { if (!document.hidden) checkIn(); }, 15000);
  if (!document.hidden) checkIn();
})();
