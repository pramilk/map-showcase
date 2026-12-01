import { describe, expect, it } from 'vitest';
import { PortalControl } from './PortalControl';

describe('PortalControl', () => {
  it('hands MapLibre a framed element and removes it again', () => {
    const control = new PortalControl();
    const element = control.onAdd();
    expect(element.className).toBe('maplibregl-ctrl maplibregl-ctrl-group');
    document.body.append(element);
    control.onRemove();
    expect(element.isConnected).toBe(false);
  });
});
