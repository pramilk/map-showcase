import { DeliveryDraft } from './DeliveryDraft';

/** A ready-made run between well-known places in Seattle, to show what the planner does. */
export const exampleDraft = (): DeliveryDraft =>
  new DeliveryDraft({ lat: 47.5812, lon: -122.3345 }, [
    { point: { lat: 47.6097, lon: -122.3425 }, name: 'Pike Place Market' },
    { point: { lat: 47.651, lon: -122.3473 }, name: 'Fremont Troll' },
    { point: { lat: 47.5599, lon: -122.2865 }, name: 'Columbia City' },
    { point: { lat: 47.6205, lon: -122.3493 }, name: 'Space Needle', to: 10 * 60 },
    { point: { lat: 47.6677, lon: -122.3844 }, name: 'Ballard' },
    { point: { lat: 47.6553, lon: -122.3035 }, name: 'University of Washington', priority: true },
    { point: { lat: 47.6301, lon: -122.315 }, name: 'Volunteer Park' },
    { point: { lat: 47.602, lon: -122.334 }, name: 'Pioneer Square', place: 'last' },
  ]);
