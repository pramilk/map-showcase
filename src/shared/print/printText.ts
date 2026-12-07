/** How long the hidden page is kept after the print dialog opens, for browsers that print in the background. */
const CLEAN_UP_MS = 60_000;

const BASE_STYLE = `
  @page { margin: 16mm; }
  * { box-sizing: border-box; }
  body { font: 13px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #17211c; margin: 0; }
  h1 { font-size: 22px; line-height: 1.25; margin: 0 0 4px; }
  .sub { color: #4b5a52; margin: 0 0 18px; font-size: 14px; }
  .note { color: #4b5a52; font-size: 11.5px; margin: 6px 0 0; }
  footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #c9d3cd; color: #4b5a52; font-size: 11px; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

/**
 * Prints a page of its own, built by `fill` in a hidden frame, without the site around it. Everything is added with
 * DOM calls and `textContent`, never as markup, so no text from a feed or the address can become part of the page.
 */
export function printDocument(
  title: string,
  fill: (page: Document) => void,
  style = '',
  host: Document = document,
): void {
  const frame = host.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  host.body.append(frame);
  const page = frame.contentDocument;
  const view = frame.contentWindow;
  if (!page || !view) {
    frame.remove();
    return;
  }
  page.title = title;
  const sheet = page.createElement('style');
  sheet.textContent = BASE_STYLE + style;
  page.head.append(sheet);
  fill(page);
  view.focus();
  view.print();
  setTimeout(() => frame.remove(), CLEAN_UP_MS);
}

/** Prints a title and some lines of text. */
export function printText(title: string, text: string, host: Document = document): void {
  printDocument(
    title,
    (page) => {
      const heading = page.createElement('h1');
      heading.textContent = title;
      const body = page.createElement('pre');
      body.style.cssText = 'font:inherit;white-space:pre-wrap;margin:0';
      body.textContent = text;
      page.body.append(heading, body);
    },
    '',
    host,
  );
}
