import type { FaqEntry } from './FaqEntry';

/** A screenshot in public/howto/, made by scripts/generate-howto-screenshots.mjs. */
export interface ToolFigure {
  /** The file name without its ending. */
  name: string;
  alt: string;
  caption: string;
}

/** The written content of a tool page. */
export interface ToolPageText {
  title: string;
  description: string;
  /** Three very short things to do, shown at the top of the tool. */
  quickSteps: readonly [string, string, string];
  steps: readonly string[];
  /** Pictures of the tool in use. */
  figures: readonly ToolFigure[];
  method: string;
  faq: readonly FaqEntry[];
  /** Slug of the blog article that explains the tool. */
  article?: string;
}
