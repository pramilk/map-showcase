/** Rules for the whole run. Times are minutes after midnight. */
export interface DeliverySettings {
  departAt: number;
  /** Minutes spent at a stop that does not say otherwise. */
  serviceMinutes: number;
  returnToStart: boolean;
  shiftEndsAt?: number | undefined;
}

export const DEFAULT_SETTINGS: DeliverySettings = { departAt: 9 * 60, serviceMinutes: 5, returnToStart: true };
