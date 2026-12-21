const statusText = {
  pair: 'Privates Staging · Testgerät koppeln',
  expired: 'Testzugang ist ungültig. Bitte erneut koppeln.',
  invalid: 'Gerätename, Testgeräteplatz und Kopplungscode prüfen.',
  invalidCode: 'Der Kopplungscode ist ungültig.',
  occupied: 'Dieser Testgeräteplatz ist bereits belegt.',
  unavailable: 'Privates Notify-Staging ist gerade nicht erreichbar.',
  credentialError: 'Der Windows-Gerätezugang konnte nicht gelesen oder gespeichert werden.',
  busy: 'Eine Notify-Anfrage läuft bereits.'
};

export function createNotifyStagingUI({ root, menu, bridge, dateFormat }) {
  if (!bridge?.postMessage || !bridge?.addEventListener) return { refresh() {} };
  const element = id => root.querySelector('#' + id);
  const fallback = element('notifyBrowserFallback');
  const panel = element('notifyStaging');
  const status = element('notifyStagingStatus');
  const form = element('notifyPair');
  const inbox = element('notifyInbox');
  const messages = element('notifyMessages');
  const unread = element('notifyUnread');
  const empty = element('notifyEmpty');
  const markRead = element('notifyMarkRead');
  const refresh = element('notifyRefresh');
  const pairButton = form.querySelector('button');
  let pending = null;
  let active = false;
  let canPair = false;
  let readIds = [];

  function setPending(value) {
    pending = value;
    refresh.disabled = pairButton.disabled = !!value;
    markRead.disabled = !!value || markRead.dataset.enabled !== 'true';
  }

  function request(type, payload = {}) {
    if (pending) return;
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      setPending(null);
      if (active) render({ state: 'unavailable' });
    }, 14000);
    setPending({ id, timer });
    bridge.postMessage({ type, id, ...payload });
  }

  function render({ state, inbox: result }) {
    const count = state === 'ok' ? result.unread : 0;
    if (state === 'ok') canPair = false;
    if (['pair', 'expired', 'invalid', 'invalidCode', 'occupied'].includes(state)) canPair = true;
    form.hidden = !canPair;
    inbox.hidden = state !== 'ok';
    readIds = state === 'ok' ? result.messages.map(message => message.id) : [];
    messages.replaceChildren(...(state === 'ok' ? result.messages.map(createMessage) : []));
    empty.hidden = readIds.length > 0;
    unread.textContent = count + ' ungelesen';
    markRead.dataset.enabled = String(count > 0 && readIds.length > 0);
    markRead.disabled = markRead.dataset.enabled !== 'true';
    menu.toggleAttribute('data-notify-unread', count > 0);
    if (count > 0) menu.dataset.notifyUnread = count > 999 ? '999+' : String(count);
    menu.setAttribute('aria-label', count > 0 ? '06 Notify – ' + count + ' ungelesen' : '06 Notify');
    status.textContent = state === 'ok' ? 'Privates Staging · verbunden' : statusText[state] ?? statusText.unavailable;
  }

  function createMessage(message) {
    const document = root.ownerDocument;
    const item = document.createElement('li');
    const heading = document.createElement('h4');
    const meta = document.createElement('p');
    const body = document.createElement('p');
    heading.textContent = message.title;
    meta.textContent = message.sender + ' · ' + dateFormat.format(message.created);
    meta.className = 'notify-message-meta';
    body.textContent = message.body;
    item.append(heading, meta, body);
    return item;
  }

  bridge.addEventListener('message', ({ data }) => {
    if (data?.type !== 'notifyStagingResult' || !pending || data.id !== pending.id) return;
    clearTimeout(pending.timer);
    setPending(null);
    if (!active) {
      active = true;
      fallback.hidden = true;
      panel.hidden = false;
      setInterval(() => {
        if (!canPair && !document.hidden) request('notifyStagingInbox');
      }, 30000);
    }
    render(data);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(form);
    form.elements.namedItem('code').value = '';
    request('notifyStagingPair', { name: data.get('name').trim(), slot: Number(data.get('slot')), code: data.get('code').trim() });
  });
  refresh.onclick = () => request('notifyStagingInbox');
  markRead.onclick = () => request('notifyStagingRead', { ids: readIds });
  request('notifyStagingInbox');
  return { refresh: () => { if (active && !canPair) request('notifyStagingInbox'); } };
}
