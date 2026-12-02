import { describe, expect, it } from 'vitest';
import { colorText, contrastRatio, firstColor, over, parseColor, readableOn, shade, toHex } from './colors';

describe('parseColor', () => {
  it('reads the ways a style writes a colour', () => {
    expect(parseColor('#f8f4f0')).toEqual({ r: 248, g: 244, b: 240, a: 1 });
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('rgb(10, 20, 30)')).toEqual({ r: 10, g: 20, b: 30, a: 1 });
    expect(parseColor('rgba(10,20,30,0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseColor('white')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
  });

  it('reads hsl as the colour it names', () => {
    expect(parseColor('hsl(0,100%,50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor('hsl(120,100%,25%)')).toEqual({ r: 0, g: 128, b: 0, a: 1 });
    // Bright's land.
    expect(toHex(parseColor('hsl(47,26%,88%)') as never)).toBe('#e8e5d8');
    expect(parseColor('hsla(220,40%,50%,0.4)')?.a).toBe(0.4);
  });

  it('says nothing for what is not a colour', () => {
    expect(parseColor('not a colour')).toBeNull();
    expect(parseColor('#12')).toBeNull();
    expect(parseColor('rgb(1,2)')).toBeNull();
    expect(parseColor(['get', 'colour'])).toBeNull();
    expect(parseColor(4)).toBeNull();
  });
});

describe('colours as text', () => {
  it('writes #rrggbb for a picker and rgb or rgba for a style', () => {
    expect(toHex({ r: 1, g: 2, b: 255, a: 1 })).toBe('#0102ff');
    expect(colorText({ r: 1, g: 2, b: 3, a: 1 })).toBe('rgb(1,2,3)');
    expect(colorText({ r: 1, g: 2, b: 3, a: 0.5 })).toBe('rgba(1,2,3,0.5)');
  });

  it('finds the first colour inside an expression', () => {
    expect(firstColor(['interpolate', ['linear'], ['zoom'], 5, 'hsl(0,100%,50%)', 10, '#000'])).toEqual({
      r: 255,
      g: 0,
      b: 0,
      a: 1,
    });
    expect(firstColor({ stops: [[5, '#102030']] })).toEqual({ r: 16, g: 32, b: 48, a: 1 });
    expect(firstColor(['get', 'x'])).toBeNull();
  });
});

describe('contrast', () => {
  it('is 21 for black on white and 1 for the same colour', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
    expect(contrastRatio(white, black)).toBeCloseTo(21, 5);
  });

  it('matches a known pair: #767676 on white is the least that passes AA (4.54)', () => {
    expect(contrastRatio(parseColor('#767676') as never, parseColor('#fff') as never)).toBeCloseTo(4.54, 2);
  });

  it('picks the ink that reads better', () => {
    expect(toHex(readableOn(parseColor('#f8f4f0') as never))).toBe('#1a201d');
    expect(toHex(readableOn(parseColor('#1d2740') as never))).toBe('#ffffff');
  });
});

describe('mixing', () => {
  it('lays a half-clear colour over another', () => {
    const mixed = over({ r: 255, g: 0, b: 0, a: 0.5 }, { r: 0, g: 0, b: 255, a: 1 });
    expect(mixed).toEqual({ r: 127.5, g: 0, b: 127.5, a: 1 });
  });

  it('moves towards black and towards white', () => {
    expect(shade({ r: 100, g: 100, b: 100, a: 1 }, -0.5)).toEqual({ r: 50, g: 50, b: 50, a: 1 });
    expect(shade({ r: 100, g: 100, b: 100, a: 1 }, 0.5)).toEqual({ r: 178, g: 178, b: 178, a: 1 });
  });
});
