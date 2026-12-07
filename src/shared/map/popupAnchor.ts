/** Which edge of a popup touches its point: the popup then hangs off the opposite side. */
export type PopupAnchor = 'top' | 'bottom' | 'left' | 'right';

/**
 * The anchor that puts a popup on the far side of its point from `other`, so that a line drawn between the two is not
 * covered by it. Both are in screen pixels, y downwards. The side the two are further apart on decides.
 */
export function popupAnchorAwayFrom(point: { x: number; y: number }, other: { x: number; y: number }): PopupAnchor {
  const dx = other.x - point.x;
  const dy = other.y - point.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'top' : 'bottom';
  return dx < 0 ? 'left' : 'right';
}
