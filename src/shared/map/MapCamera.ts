/** What the map is looking at. */
export interface MapCamera {
  lat: number;
  lon: number;
  zoom: number;
  /** Degrees clockwise from north that are at the top of the screen. */
  bearing: number;
  /** Tilt from straight down, degrees. */
  pitch: number;
}
