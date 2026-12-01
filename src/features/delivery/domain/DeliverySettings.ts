/** Rules for the whole run. Times are minutes after midnight. */
export interface DeliverySettings {
  departAt: number;
  /** Minutes spent at a stop that does not say otherwise. */
  serviceMinutes: number;
  returnToStart: boolean;
  shiftEndsAt?: number | undefined;
  /** Visit the stops in the order listed instead of finding the best one. */
  keepOrder?: boolean | undefined;
}

export const DEFAULT_SETTINGS: DeliverySettings = { departAt: 9 * 60, serviceMinutes: 5, returnToStart: true };
