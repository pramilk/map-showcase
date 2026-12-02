import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import { labelContrast } from './contrast';
import { decodeDesignerView, encodeDesignerView, readDesign } from './designState';
import { applyDesign, type Design, EMPTY_DESIGN, groupOf, isUntouched, scaleSize } from './styleModel';

const layers = [
  { id: 'background', type: 'background', paint: { 'background-color': '#f8f4f0' } },
  { id: 'water', type: 'fill', source: 's', 'source-layer': 'water', paint: { 'fill-color': 'hsl(205,56%,73%)' } },
  {
    id: 'park',
    type: 'fill',
    source: 's',
    'source-layer': 'park',
    paint: { 'fill-color': '#cfe0c0', 'fill-outline-color': '#999' },
  },
  { id: 'landcover-wood', type: 'fill', source: 's', 'source-layer': 'landcover', paint: { 'fill-color': '#b8d0a8' } },
  { id: 'landuse-residential', type: 'fill', source: 's', 'source-layer': 'landuse', paint: { 'fill-color': '#eee' } },
  { id: 'building', type: 'fill', source: 's', 'source-layer': 'building', paint: { 'fill-color': '#e0d8d0' } },
  {
    id: 'road-casing',
    type: 'line',
    source: 's',
    'source-layer': 'transportation',
    paint: { 'line-color': '#c08040', 'line-width': 4 },
  },
  {
    id: 'road',
    type: 'line',
    source: 's',
    'source-layer': 'transportation',
    paint: { 'line-color': '#fc8', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 8] },
  },
  {
    id: 'label_city',
    type: 'symbol',
    source: 's',
    'source-layer': 'place',
    layout: {
      'text-field': '{name}',
      'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 10, 18],
      'text-padding': 2,
    },
    paint: { 'text-color': '#333', 'text-halo-color': '#fff', 'text-halo-width': 1.2 },
  },
  {
    id: 'water_name',
    type: 'symbol',
    source: 's',
    'source-layer': 'water_name',
    layout: { 'text-field': '{name}', 'text-size': 12 },
    paint: { 'text-color': '#9fa2e0', 'text-halo-color': 'rgba(255,255,255,0.7)', 'text-halo-width': 1 },
  },
] as unknown as LayerSpecification[];

const base: StyleSpecification = { version: 8, sources: {}, layers };
const design = (change: Partial<Design>): Design => ({ ...EMPTY_DESIGN, ...change });
const layer = (style: StyleSpecification, id: string) =>
  style.layers.find((candidate) => candidate.id === id) as never as {
    paint: Record<string, unknown>;
    layout: Record<string, unknown>;
  };

describe('groupOf', () => {
  it('sorts layers by what they draw', () => {
    const group = (id: string) => groupOf(layers.find((candidate) => candidate.id === id) as never);
    expect(group('background')).toBe('land');
    expect(group('water')).toBe('water');
    expect(group('park')).toBe('parks');
    expect(group('landcover-wood')).toBe('parks');
    expect(group('landuse-residential')).toBe('land');
    expect(group('building')).toBe('buildings');
    expect(group('road')).toBe('roads');
    expect(group('label_city')).toBe('placeLabels');
    expect(group('water_name')).toBe('waterLabels');
  });
});

describe('applyDesign', () => {
  it('changes nothing for an empty design, and does not touch the base', () => {
    const before = JSON.stringify(base);
    const made = applyDesign(base, EMPTY_DESIGN);
    expect(layer(made, 'water').paint['fill-color']).toBe('hsl(205,56%,73%)');
    expect(JSON.stringify(base)).toBe(before);
  });

  it('colours a whole group, with the casings of roads a shade darker', () => {
    const made = applyDesign(base, design({ colors: { water: '#112233', roads: '#ffffff', land: '#101010' } }));
    expect(layer(made, 'water').paint['fill-color']).toBe('#112233');
    expect(layer(made, 'background').paint['background-color']).toBe('#101010');
    expect(layer(made, 'landuse-residential').paint['fill-color']).toBe('#101010');
    expect(layer(made, 'road').paint['line-color']).toBe('#ffffff');
    expect(layer(made, 'road-casing').paint['line-color']).toBe('rgb(184,184,184)');
  });

  it('drops the pale outline of a park that is given a colour', () => {
    const made = applyDesign(base, design({ colors: { parks: '#00aa00' } }));
    expect(layer(made, 'park').paint['fill-outline-color']).toBeUndefined();
  });

  it('gives the names a halo of the colour behind them, so they do not glow on a dark map', () => {
    const made = applyDesign(base, design({ colors: { land: '#101010', water: '#001020', labels: '#eeeeee' } }));
    expect(layer(made, 'label_city').paint['text-halo-color']).toBe('#101010');
    expect(layer(made, 'water_name').paint['text-halo-color']).toBe('#001020');
    expect(layer(made, 'label_city').paint['text-color']).toBe('#eeeeee');
  });

  it('lets an edit on one layer win over its group', () => {
    const made = applyDesign(
      base,
      design({ colors: { roads: '#ffffff' }, edits: { road: { color: '#ff0000', opacity: 0.5, scale: 2 } } }),
    );
    expect(layer(made, 'road').paint['line-color']).toBe('#ff0000');
    expect(layer(made, 'road').paint['line-opacity']).toBe(0.5);
    expect(layer(made, 'road').paint['line-width']).toEqual(['interpolate', ['linear'], ['zoom'], 10, 2, 16, 16]);
    expect(layer(made, 'road-casing').paint['line-color']).toBe('rgb(184,184,184)');
  });

  it('hides a group, or one layer', () => {
    const made = applyDesign(base, design({ hidden: ['buildings'], edits: { water: { hidden: true } } }));
    expect(layer(made, 'building').layout['visibility']).toBe('none');
    expect(layer(made, 'water').layout['visibility']).toBe('none');
    expect(layer(made, 'park').layout['visibility']).toBeUndefined();
  });

  it('sizes the names, and spaces them by density', () => {
    const bigger = applyDesign(base, design({ labelScale: 1.5, density: 1 }));
    expect(layer(bigger, 'water_name').layout['text-size']).toBe(18);
    expect(layer(bigger, 'label_city').layout['text-size']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      4,
      15,
      10,
      27,
    ]);
    // Many names: no padding, never below nothing.
    expect(layer(bigger, 'label_city').layout['text-padding']).toBe(0);
    const fewer = applyDesign(base, design({ density: 0 }));
    expect(layer(fewer, 'label_city').layout['text-padding']).toBe(14);
  });

  it('is untouched only when nothing is set', () => {
    expect(isUntouched(EMPTY_DESIGN)).toBe(true);
    expect(isUntouched(design({ density: 0.6 }))).toBe(false);
  });
});

describe('scaleSize', () => {
  it('scales numbers, zoom curves and steps, and leaves an unknown expression alone', () => {
    expect(scaleSize(10, 1.5)).toBe(15);
    expect(
      scaleSize(
        {
          stops: [
            [5, 2],
            [10, 4],
          ],
        },
        2,
      ),
    ).toEqual({
      stops: [
        [5, 4],
        [10, 8],
      ],
    });
    expect(scaleSize(['step', ['zoom'], 10, 8, 14], 2)).toEqual(['step', ['zoom'], 20, 8, 28]);
    expect(scaleSize(['get', 'size'], 2)).toEqual(['*', 2, ['get', 'size']]);
    expect(scaleSize(['case', ['>', ['zoom'], 3], 1, 2], 2)).toEqual(['case', ['>', ['zoom'], 3], 1, 2]);
  });
});

describe('labelContrast', () => {
  it('measures each name against its halo, or the ground, and puts the worst first', () => {
    const report = labelContrast(base);
    expect(report.map((row) => row.layerId)).toEqual(['water_name', 'label_city']);
    expect(report[1]?.passes).toBe(true);
    expect(report[0]?.passes).toBe(false);
  });

  it('notices when a design makes the names unreadable', () => {
    const made = applyDesign(base, design({ colors: { land: '#202020', water: '#202020', labels: '#2a2a2a' } }));
    expect(labelContrast(made).every((row) => !row.passes)).toBe(true);
  });

  it('leaves out names that are hidden', () => {
    const made = applyDesign(base, design({ hidden: ['placeLabels'] }));
    expect(labelContrast(made).map((row) => row.layerId)).toEqual(['water_name']);
  });
});

describe('the design in the address', () => {
  const sample: Design = design({
    from: 'fiord',
    colors: { water: '#112233', labels: '#eeeeee' },
    hidden: ['poi'],
    edits: { road: { color: '#ff0000', scale: 1.5, hidden: true }, 'ünï-layer': { opacity: 0.25 } },
    labelScale: 1.2,
    density: 0.8,
  });

  it('comes back as it went', () => {
    const fragment = encodeDesignerView({ basemap: 'bright', camera: null, design: sample });
    expect(decodeDesignerView(`#${fragment}`).design).toEqual(sample);
  });

  it('is empty for an untouched design', () => {
    expect(encodeDesignerView({ basemap: 'bright', camera: null, design: EMPTY_DESIGN })).toBe('');
  });

  it('ignores what it does not understand', () => {
    expect(readDesign('nonsense', 'not base64!')).toEqual(EMPTY_DESIGN);
    const bad = btoa(
      JSON.stringify({ g: { water: 'red', land: '#abcdef' }, x: ['poi', 'moon'], l: 99, e: { a: { c: 'x', s: 99 } } }),
    );
    expect(readDesign('bright', bad)).toEqual({ ...EMPTY_DESIGN, colors: { land: '#abcdef' }, hidden: ['poi'] });
  });
});
