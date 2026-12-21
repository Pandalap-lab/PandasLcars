const states = {
  not_configured: 'Der Windows-Lesezugang ist noch nicht eingerichtet.',
  auth_required: 'Der Windows-Lesezugang ist nicht mehr gültig.',
  busy: 'PANDA Notify wird gerade abgerufen.',
  unavailable: 'PANDA Notify ist gerade nicht erreichbar.',
  invalid_response: 'PANDA Notify hat keine gültigen Posteingangsdaten geliefert.'
};

export function createNotifyInboxUI({ root, menu, bridge, dateFormat }) {
  if (!bridge?.postMessage || !bridge?.addEventListener || !menu) return { refresh() {} };
  const doc = root.ownerDocument;
  const panel = root.querySelector('#notifyNative');
  const status = root.querySelector('#notifyNativeStatus');
  const list = root.querySelector('#notifyNativeMessages');
  const inbox = root.querySelector('#notifyNativeInbox');
  const empty = root.querySelector('#notifyNativeEmpty');
  const unread = root.querySelector('#notifyNativeUnread');
  const refresh = root.querySelector('#notifyNativeRefresh');
  let pending = null;
  let active = false;
  let lastState = '';

  function render(state, value) {
    lastState = state;
    const valid = state === 'ok' && Number.isSafeInteger(value?.unread) && value.unread >= 0 &&
      Array.isArray(value.messages) && value.messages.length <= 50 &&
      value.messages.every(m => m && [m.sender, m.title, m.body].every(v => typeof v === 'string') &&
        Number.isSafeInteger(m.created) && m.created >= 0 && m.created <= 253402300799999);
    if (!valid && state === 'ok') lastState = 'invalid_response';
    const count = valid ? value.unread : 0;
    if (count > 0) menu.dataset.notifyUnread = count > 999 ? '999+' : String(count);
    else menu.removeAttribute('data-notify-unread');
    menu.setAttribute('aria-label', count > 0 ? '06 Notify - ' + count + ' ungelesen' : '06 Notify');
    status.textContent = valid ? 'PANDA Notify · verbunden · nur lesen' : states[lastState] ?? states.unavailable;
    inbox.hidden = !valid;
    empty.hidden = !valid || value.messages.length > 0;
    unread.textContent = valid ? count + ' ungelesen' : '';
    list.replaceChildren(...(valid ? value.messages.map(m => {
      const row = doc.createElement('li');
      const heading = doc.createElement('h4');
      const meta = doc.createElement('p');
      const body = doc.createElement('p');
      heading.textContent = m.title;
      meta.className = 'notify-message-meta';
      meta.textContent = m.sender + ' · ' + dateFormat.format(m.created);
      body.textContent = m.body;
      row.append(heading, meta, body);
      return row;
    }) : []));
  }

  function clearPending() {
    if (pending) clearTimeout(pending.timer);
    pending = null;
    refresh.disabled = false;
  }

  function request() {
    if (pending) return;
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      clearPending();
      if (active) render('unavailable');
    }, 10000);
    pending = { id, timer };
    refresh.disabled = true;
    try { bridge.postMessage({ type: 'notifyInboxRead', id }); }
    catch { clearPending(); if (active) render('unavailable'); }
  }

  bridge.addEventListener('message', ({ data }) => {
    if (data?.type !== 'notifyInboxReadResult' || !pending || data.id !== pending.id) return;
    clearPending();
    active = true;
    panel.hidden = false;
    render(data.state, data.inbox);
  });
  const window = doc.defaultView;
  window.addEventListener('offline', () => {
    clearPending();
    if (active) render('unavailable');
  });
  window.addEventListener('online', () => { if (active) request(); });
  doc.addEventListener('visibilitychange', () => {
    if (!active) return;
    if (doc.hidden) { clearPending(); render('unavailable'); }
    else request();
  });
  window.setInterval(() => {
    if (active && !doc.hidden && !['not_configured', 'auth_required'].includes(lastState)) request();
  }, 60000);
  refresh.addEventListener('click', request);
  request();
  return { refresh: request };
}
