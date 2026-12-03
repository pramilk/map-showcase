import type { PopupContent } from './PopupContent';

/** Builds the popup as elements, so no text is ever read as HTML. */
export function popupElement({ title, rows, lead, chips, list, note, live }: PopupContent): HTMLElement {
  const root = document.createElement('div');
  const heading = root.appendChild(document.createElement('p'));
  heading.className = 'path-popup-title';
  heading.appendChild(document.createElement('span')).textContent = title;
  if (live) {
    const tag = heading.appendChild(document.createElement('span'));
    tag.className = 'path-popup-live-tag';
    tag.textContent = 'Live';
  }

  if (lead) {
    const line = root.appendChild(document.createElement('p'));
    line.className = 'path-popup-lead';
    line.appendChild(document.createElement('strong')).textContent = lead.value;
    line.appendChild(document.createElement('span')).textContent = lead.caption;
  }
  if (chips && chips.length > 0) {
    const row = root.appendChild(document.createElement('p'));
    row.className = 'path-popup-chips';
    chips.forEach((chip, i) => {
      if (i > 0) {
        const between = row.appendChild(document.createElement('span'));
        between.className = 'path-popup-chevron';
        between.textContent = '›';
        between.setAttribute('aria-hidden', 'true');
      }
      const pill = row.appendChild(document.createElement('span'));
      pill.className = 'path-popup-chip';
      pill.style.background = chip.color;
      pill.style.color = chip.ink;
      pill.textContent = chip.label;
    });
  }
  if (list && list.length > 0) {
    const items = root.appendChild(document.createElement('ul'));
    items.className = 'path-popup-list';
    for (const { chip, text, detail, live: now, status } of list) {
      const item = items.appendChild(document.createElement('li'));
      const pill = item.appendChild(document.createElement('span'));
      pill.className = 'path-popup-chip';
      pill.style.background = chip.color;
      pill.style.color = chip.ink;
      pill.textContent = chip.label;
      const words = item.appendChild(document.createElement('span'));
      words.appendChild(document.createElement('span')).textContent = text;
      const small = words.appendChild(document.createElement('small'));
      if (now) small.className = 'path-popup-live';
      small.appendChild(document.createTextNode(detail));
      if (status) {
        const word = small.appendChild(document.createElement('span'));
        word.className = `path-popup-status path-popup-status-${status.tone}`;
        word.textContent = status.text;
      }
    }
  }
  if (rows.length > 0) {
    const list = root.appendChild(document.createElement('dl'));
    for (const [label, value] of rows) {
      list.appendChild(document.createElement('dt')).textContent = label;
      list.appendChild(document.createElement('dd')).textContent = value;
    }
  }
  if (note) {
    const small = root.appendChild(document.createElement('p'));
    small.className = 'path-popup-note';
    small.textContent = note;
  }
  return root;
}
