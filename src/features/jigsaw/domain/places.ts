// Places that make a good puzzle: a picture with water, bridges, parks and a street pattern to tell one piece from another.

export interface Surprise {
  name: string;
  lat: number;
  lon: number;
  zoom: number;
}

export const SURPRISES: readonly Surprise[] = [
  { name: 'Venice', lat: 45.4375, lon: 12.3358, zoom: 13.6 },
  { name: 'Manhattan', lat: 40.7527, lon: -73.9772, zoom: 12.4 },
  { name: 'Paris', lat: 48.8566, lon: 2.3522, zoom: 12.8 },
  { name: 'Amsterdam', lat: 52.3676, lon: 4.9041, zoom: 13.3 },
  { name: 'Istanbul and the Bosphorus', lat: 41.0369, lon: 28.985, zoom: 12.2 },
  { name: 'Tokyo Bay', lat: 35.6528, lon: 139.8395, zoom: 11.8 },
  { name: 'Singapore', lat: 1.2903, lon: 103.8519, zoom: 12.5 },
  { name: 'Rome', lat: 41.9028, lon: 12.4964, zoom: 13 },
  { name: 'San Francisco Bay', lat: 37.7749, lon: -122.4194, zoom: 11.6 },
  { name: 'Seattle', lat: 47.6062, lon: -122.3321, zoom: 11.8 },
  { name: 'The Palm Jumeirah, Dubai', lat: 25.1124, lon: 55.139, zoom: 12.3 },
  { name: 'Hong Kong', lat: 22.3193, lon: 114.1694, zoom: 12 },
  { name: 'Sydney Harbour', lat: -33.8568, lon: 151.2153, zoom: 12.3 },
  { name: 'Rio de Janeiro', lat: -22.9519, lon: -43.2105, zoom: 11.8 },
  { name: 'Cape Town', lat: -33.9249, lon: 18.4241, zoom: 11.6 },
  { name: 'Lisbon', lat: 38.7223, lon: -9.1393, zoom: 12.5 },
  { name: 'Barcelona', lat: 41.3874, lon: 2.1686, zoom: 12.6 },
  { name: 'Chicago', lat: 41.8781, lon: -87.6298, zoom: 11.7 },
  { name: 'Washington, DC', lat: 38.9072, lon: -77.0369, zoom: 12.5 },
  { name: 'Vancouver', lat: 49.2827, lon: -123.1207, zoom: 12.2 },
  { name: 'Copenhagen', lat: 55.6761, lon: 12.5683, zoom: 12.8 },
  { name: 'Stockholm', lat: 59.3293, lon: 18.0686, zoom: 12.2 },
  { name: 'Florence', lat: 43.7696, lon: 11.2558, zoom: 13.5 },
  { name: 'Hamburg', lat: 53.5511, lon: 9.9937, zoom: 12.6 },
];

/** A place chosen at random, other than the one just shown if there is one. */
export function surprise(random: () => number, not?: string): Surprise {
  const choices = SURPRISES.filter((place) => place.name !== not);
  return choices[Math.floor(random() * choices.length)] ?? (SURPRISES[0] as Surprise);
}
