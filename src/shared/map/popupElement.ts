import type { PopupContent } from './PopupContent';

/** Builds the popup as elements, so no text is ever read as HTML. */
export function popupElement({ title, rows }: PopupContent): HTMLElement {
  const root = document.createElement('div');
  const heading = root.appendChild(document.createElement('p'));
  heading.className = 'path-popup-title';
  heading.textContent = title;
  const list = root.appendChild(document.createElement('dl'));
  for (const [label, value] of rows) {
    list.appendChild(document.createElement('dt')).textContent = label;
    list.appendChild(document.createElement('dd')).textContent = value;
  }
  return root;
}
