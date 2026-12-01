import { WorkerSuggester } from './Suggester';
import { WorkerGeocoder } from './WorkerGeocoder';

// The one of each that pages share, so that each learns once if the site has no Bing key, and not once per page.
export const siteGeocoder = new WorkerGeocoder();
export const siteSuggester = new WorkerSuggester();
