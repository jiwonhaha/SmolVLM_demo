(() => {
  const count = document.getElementById('presence-count');
  const status = document.getElementById('presence-status');
  const list = document.getElementById('presence-list');
  let members = [], pending = false;

  function render() {
    const online = members.filter(member => member.online).length;
    count.textContent = translate('onlineNow') + ' · ' + online;
    const format = new Intl.DateTimeFormat(language, {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
    const rows = members.map(member => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = member.name || translate('guestName') + ' ' + member.guest;
      const details = document.createElement('span');
      details.textContent = translate(member.online ? 'onlineNow' : 'offline') +
        ' · ' + format.format(new Date(member.joined * 1000));
      row.classList.toggle('online', member.online);
      row.append(label, details);
      return row;
    });
    list.replaceChildren(...rows);
  }

  async function refresh() {
    if (pending) return;
    pending = true;
    try {
      const response = await fetch('/visitors', {cache:'no-store', signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw Error();
      members = (await response.json()).members;
      render();
      if (members.length) {
        delete status.dataset.i18n;
        status.textContent = '';
      } else {
        setMessage(status, 'emptyRoster');
      }
    } catch {
      setMessage(status, 'presenceError');
    } finally {
      pending = false;
    }
  }

  document.addEventListener('camera-language-change', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, 15000);
  refresh();
})();
