// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANTIPODE_PAGE } from './antipode';
import { CHOROPLETH_PAGE } from './choropleth';
import { COUNTRY_SIZE_PAGE } from './countrySize';
import { DAY_NIGHT_PAGE } from './dayNight';
import { DELIVERY_PAGE } from './deliveryOptimizer';
import { DISPUTED_PAGE } from './disputed';
import { DISTANCE_PAGE } from './distanceBearing';
import { ECLIPSE_PAGE } from './eclipse';
import { ELEVATION_PAGE } from './elevation';
import { GEO_VIEWER_PAGE } from './geoViewer';
import { JIGSAW_PAGE } from './jigsaw';
import { OUTLINE_PAGE } from './outline';
import { PHOTOS_PAGE } from './photos';
import { PROJECTIONS_PAGE } from './projections';
import { STYLE_DESIGNER_PAGE } from './styleDesigner';
import { TRANSIT_REACH_PAGE } from './transitReach';
import { TRAVEL_TIME_PAGE } from './travelTime';

describe('tool page pictures', () => {
  it('has a file and words for every picture', () => {
    for (const { figures } of [
      DELIVERY_PAGE,
      DISTANCE_PAGE,
      ELEVATION_PAGE,
      TRAVEL_TIME_PAGE,
      TRANSIT_REACH_PAGE,
      GEO_VIEWER_PAGE,
      ANTIPODE_PAGE,
      DAY_NIGHT_PAGE,
      ECLIPSE_PAGE,
      COUNTRY_SIZE_PAGE,
      CHOROPLETH_PAGE,
      OUTLINE_PAGE,
      JIGSAW_PAGE,
      STYLE_DESIGNER_PAGE,
      DISPUTED_PAGE,
      PHOTOS_PAGE,
      PROJECTIONS_PAGE,
    ]) {
      expect(figures.length).toBeGreaterThan(0);
      for (const { name, alt, caption } of figures) {
        expect(existsSync(`public/howto/${name}.webp`), name).toBe(true);
        expect(alt && caption).toBeTruthy();
      }
    }
  });
});
