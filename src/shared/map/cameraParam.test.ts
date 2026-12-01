import { describe, expect, it } from 'vitest';
import { formatCamera, parseCamera } from './cameraParam';

describe('camera in a URL', () => {
  it('round-trips, leaving out a level, north-up view', () => {
    const flat = '10.00/47.61000/-122.33000';
    const tilted = '12.50/47.61000/-122.33000/45.0/30.0';
    for (const text of [flat, tilted]) {
      const camera = parseCamera(text);
      expect(camera && formatCamera(camera)).toBe(text);
    }
    expect(parseCamera(flat)).toEqual({ zoom: 10, lat: 47.61, lon: -122.33, bearing: 0, pitch: 0 });
  });

  it.each([null, '', '10/47', '10//1', 'a/b/c', '99/0/0', '1/91/0', '1/0/181', '1/0/0/0/90'])('rejects %j', (text) => {
    expect(parseCamera(text)).toBeNull();
  });
});
