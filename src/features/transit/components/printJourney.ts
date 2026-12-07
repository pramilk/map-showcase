import { printDocument } from '../../../shared/print/printText';
import { formatFare } from '../domain/fares';
import { formatClock, formatDuration } from '../domain/formatTime';
import type { Journey, Leg } from '../domain/journeys';

const STYLE = `
  table { width: 100%; border-collapse: collapse; }
  td { padding: 9px 0; border-top: 1px solid #dfe6e2; vertical-align: top; }
  tr:last-child td { border-bottom: 1px solid #dfe6e2; }
  .time { width: 74px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .what { width: 92px; }
  .badge { display: inline-block; min-width: 38px; padding: 1px 8px; border-radius: 6px; font-weight: 700; text-align: center; }
  .walk { color: #4b5a52; font-weight: 600; }
  .detail small { display: block; color: #4b5a52; font-size: 11.5px; }
  .fare { margin-top: 16px; padding: 10px 14px; border: 1px solid #c9d3cd; border-radius: 8px; page-break-inside: avoid; }
  .fare b { font-size: 15px; }
`;
/** A route colour from a feed is used only when it is a plain hex colour. */
const HEX = /^#?[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const colour = (value: string, fallback: string) =>
  HEX.test(value) ? (value.startsWith('#') ? value : `#${value}`) : fallback;

function element(page: Document, tag: string, text = '', className = ''): HTMLElement {
  const made = page.createElement(tag);
  if (text) made.textContent = text;
  if (className) made.className = className;
  return made;
}

function row(page: Document, time: number, what: HTMLElement, detail: HTMLElement): HTMLTableRowElement {
  const tr = page.createElement('tr');
  const cells = [
    element(page, 'td', formatClock(time), 'time'),
    element(page, 'td', '', 'what'),
    element(page, 'td', '', 'detail'),
  ];
  cells[1]?.append(what);
  cells[2]?.append(detail);
  tr.append(...cells);
  return tr;
}

function legRow(page: Document, leg: Leg, toName: string): HTMLTableRowElement {
  if (leg.kind === 'walk') {
    const detail = element(page, 'span', `Walk to ${leg.to?.name ?? toName}`);
    detail.append(element(page, 'small', formatDuration(leg.arrive - leg.depart)));
    return row(page, leg.depart, element(page, 'span', 'Walk', 'walk'), detail);
  }
  const badge = element(page, 'span', leg.route, 'badge');
  badge.style.background = colour(leg.color, '#17211c');
  badge.style.color = colour(leg.textColor, '#ffffff');
  const detail = element(page, 'span', `${leg.from.name}`);
  detail.style.fontWeight = '600';
  detail.append(
    element(
      page,
      'small',
      `Towards ${leg.headsign || leg.to.name}. ${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'}, off at ${leg.to.name} at ${formatClock(leg.arrive)}.`,
    ),
  );
  return row(page, leg.depart, badge, detail);
}

/** Prints the chosen way: when to leave and arrive, every step with its line, and the fare. */
export function printJourney(journey: Journey, fromName: string | null, toName: string | null, currency = 'USD'): void {
  const from = fromName ?? 'A';
  const to = toName ?? 'B';
  printDocument(
    `${from} to ${to}`,
    (page) => {
      page.body.append(
        element(page, 'h1', `${from} to ${to}`),
        element(
          page,
          'p',
          `Leave ${formatClock(journey.depart)}, arrive ${formatClock(journey.arrive)}, ${formatDuration(journey.arrive - journey.depart)}`,
          'sub',
        ),
      );
      const table = page.createElement('table');
      const body = page.createElement('tbody');
      for (const leg of journey.legs) body.append(legRow(page, leg, to));
      body.append(row(page, journey.arrive, element(page, 'span', 'Arrive', 'walk'), element(page, 'span', to)));
      table.append(body);
      page.body.append(table);
      if (journey.fare) {
        const { amounts, complete } = journey.fare;
        const fare = element(page, 'div', '', 'fare');
        fare.append(
          element(page, 'b', `${complete ? '' : 'From '}${formatFare(amounts.adult, currency)} adult`),
          element(
            page,
            'span',
            `  ·  youth ${formatFare(amounts.youth, currency)}  ·  reduced ${formatFare(amounts.reduced, currency)}`,
          ),
          element(
            page,
            'p',
            'Estimated for an ORCA card, with a transfer credited. It leaves out passes, daily caps and cash surcharges.',
            'note',
          ),
        );
        page.body.append(fare);
      }
      page.body.append(
        element(
          page,
          'footer',
          `Times are from the published timetable and do not allow for delays. Printed ${new Date().toLocaleDateString(undefined, { dateStyle: 'long' })} from MapShowcase.`,
        ),
      );
    },
    STYLE,
  );
}
