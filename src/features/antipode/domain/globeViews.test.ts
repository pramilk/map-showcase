import { geoArea } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { WORLD_COUNTRIES } from '../../../shared/world/worldCountries110m';
import {
  antipodalGeometry,
  exportOverlaySvg,
  GLOBE_SIZE,
  globePoint,
  globeXY,
  landOf,
  overlayPoint,
  overlayXY,
  renderOverlay,
  rotateGlobe,
  zoomOverlayAt,
} from './globeViews';

const land = landOf(WORLD_COUNTRIES);

describe('globeViews', () => {
  it('keeps the flipped land the same size, so no ring is inside out', () => {
    expect(geoArea(antipodalGeometry(land))).toBeCloseTo(geoArea(land), 3);
  });

  it('maps between a globe and places, and hides the far side', () => {
    const centre = { lat: 40, lon: -3 };
    const middle = GLOBE_SIZE / 2;
    expect(globePoint(centre, middle, middle)?.lat).toBeCloseTo(40);
    expect(globePoint(centre, 0, 0)).toBeNull();
    expect(globeXY(centre, centre)?.[0]).toBeCloseTo(middle);
    expect(globeXY(centre, { lat: -40, lon: 177 })).toBeNull();
    expect(rotateGlobe(centre, 10, 0).lon).toBeLessThan(-3);
  });

  it('maps between the flat world and places, and zooms about a point', () => {
    expect(overlayPoint(...overlayXY({ lat: 30, lon: 60 }))).toEqual({ lat: 30, lon: 60 });
    expect(overlayPoint(-1, 10)).toBeNull();
    const view = zoomOverlayAt({ zoom: 1, cx: 480, cy: 240 }, 2, 480, 240);
    expect(view).toEqual({ zoom: 2, cx: 480, cy: 240 });
  });

  it('saves the world map as a picture with the places named', () => {
    const svg = exportOverlaySvg(renderOverlay(land), [{ lat: 0, lon: 0, name: 'A & B' }]);
    expect(svg).toContain('A &amp; B');
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
