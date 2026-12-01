import type { IControl } from 'maplibre-gl';

/**
 * An empty MapLibre control for React to render into. It gets the same frame as the zoom buttons and stacks with
 * them, so custom controls need no positioning of their own.
 */
export class PortalControl implements IControl {
  readonly element: HTMLElement;

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'maplibregl-ctrl maplibregl-ctrl-group';
  }

  onAdd(): HTMLElement {
    return this.element;
  }

  onRemove(): void {
    this.element.remove();
  }
}
