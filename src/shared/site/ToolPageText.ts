import type { FaqEntry } from './FaqEntry';

/** The written content of a tool page. */
export interface ToolPageText {
  title: string;
  description: string;
  /** Three very short things to do, shown at the top of the tool. */
  quickSteps: readonly [string, string, string];
  steps: readonly string[];
  method: string;
  faq: readonly FaqEntry[];
  /** Slug of the blog article that explains the tool. */
  article?: string;
}
