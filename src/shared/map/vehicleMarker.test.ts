import { describe, expect, it } from 'vitest';
import { drawVehicle, vehicleHeadingId, vehicleIconId } from './vehicleMarker';

describe('vehicle markers', () => {
  it('names each marker by what it shows, in plain colours', () => {
    expect(vehicleIconId('bus', '#FDB71A', '#000000')).toBe('vehicle:bus:fdb71a:000000');
    expect(vehicleIconId('train', 'not a colour', '#fff')).toBe('vehicle:train:14513f:ffffff');
    expect(vehicleIconId('bus', '#123456', '')).toBe('vehicle:bus:123456:ffffff');
    expect(vehicleHeadingId('#28813F')).toBe('vehicle-heading:28813f');
  });

  it('draws nothing for an id that is not a vehicle', () => {
    expect(drawVehicle('badge-3')).toBeNull();
    expect(drawVehicle('vehicle:car:ffffff:000000')).toBeNull();
    expect(drawVehicle('vehicle-heading:red')).toBeNull();
  });
});
