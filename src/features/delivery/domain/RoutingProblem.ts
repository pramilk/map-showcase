import type { Travel } from '../../../shared/routing/OneToManySearch';
import type { DeliverySettings } from './DeliverySettings';
import type { StopRules } from './Stop';

/** What the optimizer works on: the stops' rules and the travel between every pair of places. */
export interface RoutingProblem {
  stops: readonly StopRules[];
  /** Index 0 is the start and stop `i` is index `i + 1`; null where there is no way by road. */
  travel: readonly (readonly (Travel | null)[])[];
  settings: DeliverySettings;
}
