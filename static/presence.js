(() => {
  const form = document.getElementById('presence-form');
  const input = document.getElementById('presence-name');
  const count = document.getElementById('presence-count');
  const status = document.getElementById('presence-status');
  const list = document.getElementById('presence-list');
  const apply = form.querySelector('button');
  const storageKey = 'camera-visitor-token';
  let token, members = [], pending = false, edited = false;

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

  function render() {
    const online = members.filter(member => member.online).length;
    count.textContent = members.length ? translate('onlineNow') + ' · ' + online : '';
    const format = new Intl.DateTimeFormat(language, {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
    const rows = members.map(member => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = member.name || translate('guestName') + ' ' + member.guest;
      if (member.you) label.textContent += ' (' + translate('yourself') + ')';
      const details = document.createElement('span');
      details.textContent = translate(member.online ? 'onlineNow' : 'offline') +
        ' · ' + format.format(new Date(member.joined * 1000));
      row.classList.toggle('online', member.online);
      row.append(label, details);
      return row;
    });
    list.replaceChildren(...rows);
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
      members = data.members;
      const self = members.find(member => member.you);
      if (name !== undefined && input.value.trim() === name) edited = false;
      if (!edited && self) input.value = self.name;
      if (name !== undefined || status.dataset.i18n !== 'renameError') {
        delete status.dataset.i18n;
        status.textContent = '';
      }
      render();
    } catch {
      setMessage(status, name === undefined ? 'presenceError' : 'renameError');
      count.textContent = '…';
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
  document.addEventListener('camera-language-change', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIn(); });
  setInterval(() => { if (!document.hidden) checkIn(); }, 15000);
  if (!document.hidden) checkIn();
})();
