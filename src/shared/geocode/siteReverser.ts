import { WorkerReverser } from './Reverser';

/** The one finder of addresses at positions that pages share, so that it learns once if the site has no key. */
export const siteReverser = new WorkerReverser();
