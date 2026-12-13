/** Enlarge exactly the image currently shown in Mission Control, including any labelled fallback. */
export function createApodPreview({document, getThumbnail, getCaption, getSource, openSource}) {
  const box = document.createElement('dialog');
  box.id = 'sxApodPreview';
  box.setAttribute('aria-labelledby', 'sxApodPreviewTitle');
  box.innerHTML = `
    <h2 id="sxApodPreviewTitle">NASA APOD · BILDANSICHT</h2>
    <img alt="" referrerpolicy="no-referrer">
    <p class="sx-apod-preview-error" role="status" hidden>Das vergrößerte Bild konnte nicht geladen werden.</p>
    <p class="sx-apod-preview-caption"></p>
    <div class="sx-apod-preview-actions">
      <button type="button" data-apod-source>NASA APOD QUELLE ↗</button>
      <button type="button" data-apod-close autofocus>SCHLIESSEN</button>
    </div>`;
  document.body.append(box);

  const image = box.querySelector('img');
  const error = box.querySelector('.sx-apod-preview-error');
  const caption = box.querySelector('.sx-apod-preview-caption');
  const close = box.querySelector('[data-apod-close]');
  let thumbnail = null, source = null;

  function show() {
    if (!thumbnail || box.open) return;
    const url = thumbnail.getAttribute('src');
    if (!url) return;
    source = getSource();
    caption.textContent = getCaption();
    image.alt = thumbnail.alt;
    error.hidden = true;
    image.hidden = false;
    image.src = url;
    box.showModal();
  }
  function activate(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) show();
  }

  image.addEventListener('error', () => {
    if (!box.open) return;
    image.hidden = true;
    error.hidden = false;
  });
  box.querySelector('[data-apod-source]').addEventListener('click', () => {
    if (source) openSource(source);
  });
  close.addEventListener('click', () => box.close());
  box.addEventListener('close', () => {
    if (box.open) return;
    image.removeAttribute('src');
    source = null;
    // Keep keyboard focus in Mission Control only if the thumbnail still belongs to it.
    if (thumbnail && !thumbnail.closest('[hidden]')) thumbnail.focus();
  });

  function updateLabel() {
    if (thumbnail) thumbnail.setAttribute('aria-label',
      thumbnail.alt ? `NASA-Bild vergrößern: ${thumbnail.alt}` : 'NASA-Bild vergrößern');
  }

  return {
    updateLabel,
    setActive(active) {
      if (active && !thumbnail) {
        thumbnail = getThumbnail();
        if (!thumbnail) return;
        thumbnail.setAttribute('role', 'button');
        thumbnail.setAttribute('tabindex', '0');
        thumbnail.setAttribute('aria-haspopup', 'dialog');
        thumbnail.setAttribute('aria-controls', box.id);
        thumbnail.addEventListener('click', show);
        thumbnail.addEventListener('keydown', activate);
        updateLabel();
      } else if (!active && thumbnail) {
        thumbnail.removeEventListener('click', show);
        thumbnail.removeEventListener('keydown', activate);
        for (const attr of ['role', 'tabindex', 'aria-haspopup', 'aria-controls', 'aria-label']) {
          thumbnail.removeAttribute(attr);
        }
        thumbnail = null;
        if (box.open) box.close();
      }
    }
  };
}
