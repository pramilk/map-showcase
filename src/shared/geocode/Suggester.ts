import { type AddressSuggestion, MAX_ADDRESS_LENGTH, SUGGEST_PATH, type SuggestHint } from './geocodeApi';

/** Completes an address as it is typed. */
export interface Suggester {
  /**
   * Best first; empty when there are none or the service cannot be reached: typing must never be held up. The hint
   * only helps to rank nearby places first.
   */
  suggest(typed: string, signal?: AbortSignal, hint?: SuggestHint): Promise<AddressSuggestion[]>;
}

/** Asks this site's Worker, which asks Bing Maps. */
export class WorkerSuggester implements Suggester {
  readonly #send: typeof fetch;
  /** Set once the Worker says it has no key, so the page stops asking. */
  #unavailable = false;

  constructor(send: typeof fetch = (input, init) => fetch(input, init)) {
    this.#send = send;
  }

  async suggest(typed: string, signal?: AbortSignal, hint?: SuggestHint): Promise<AddressSuggestion[]> {
    if (this.#unavailable) return [];
    try {
      // In the body, so that what is typed never appears in a web address.
      const response = await this.#send(SUGGEST_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: typed.slice(0, MAX_ADDRESS_LENGTH), ...(hint ? { hint } : {}) }),
        ...(signal ? { signal } : {}),
      });
      if (response.status === 503) this.#unavailable = true;
      if (!response.ok) return [];
      return ((await response.json()) as { suggestions: AddressSuggestion[] }).suggestions;
    } catch {
      return [];
    }
  }
}
