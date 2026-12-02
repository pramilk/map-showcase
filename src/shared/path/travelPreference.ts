// The way of travelling a visitor last chose in a path tool, kept in this browser so that the tool opens with it next
// time. It is a preference, not part of what a page shows: a shared link still says its own way of travelling.
import { isTravelChoice, type TravelChoice } from './travelChoice';

const key = (tool: string) => `travel-choice:${tool}`;

/** The last choice made in this tool, or null. Storage can be blocked, which is not an error. */
export function readTravelChoice(tool: string, storage: () => Pick<Storage, 'getItem'> = () => localStorage) {
  try {
    const saved = storage().getItem(key(tool));
    return isTravelChoice(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveTravelChoice(
  tool: string,
  choice: TravelChoice,
  storage: () => Pick<Storage, 'setItem'> = () => localStorage,
): void {
  try {
    storage().setItem(key(tool), choice);
  } catch {
    // The choice still applies on this page.
  }
}
