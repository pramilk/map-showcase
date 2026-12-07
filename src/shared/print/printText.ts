/** How long the hidden page is kept after the print dialog opens, for browsers that print in the background. */
const CLEAN_UP_MS = 60_000;

/** Prints a title and some lines of text on their own, without the page around them. */
export function printText(title: string, text: string, host: Document = document): void {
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
  const style = page.createElement('style');
  style.textContent =
    'body{font:14px/1.5 system-ui,sans-serif;margin:2rem;color:#111}h1{font-size:18px;margin:0 0 1rem}' +
    'pre{font:inherit;white-space:pre-wrap;margin:0}';
  const heading = page.createElement('h1');
  heading.textContent = title;
  const body = page.createElement('pre');
  body.textContent = text;
  page.head.append(style);
  page.body.append(heading, body);
  view.focus();
  view.print();
  setTimeout(() => frame.remove(), CLEAN_UP_MS);
}
