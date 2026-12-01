import type { FaqEntry } from './FaqEntry';

/** The written content of a tool page. */
export interface ToolPageText {
  title: string;
  description: string;
  intro: string;
  steps: readonly string[];
  method: string;
  faq: readonly FaqEntry[];
  /** Slug of the blog article that explains the tool. */
  article?: string;
}
