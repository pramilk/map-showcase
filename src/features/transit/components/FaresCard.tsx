import { FARE_CATEGORIES, FARE_CATEGORY_NAMES, type FareService, type FareTable, formatFare } from '../domain/fares';

type FareInfo = Pick<FareTable, 'currency' | 'transferMinutes' | 'services' | 'links'>;

const cell = (amount: number | null, currency: string) => (amount === null ? '–' : formatFare(amount, currency));

/** The adult fare of a service, or its range where it depends on the stops. */
function adultFare(service: FareService, currency: string): string {
  if (service.adultRange) {
    const [low, high] = service.adultRange;
    return low === high ? formatFare(low, currency) : `${formatFare(low, currency)}–${formatFare(high, currency)}`;
  }
  return cell(service.fare.adult, currency);
}

/** What one ride costs on each service, for each kind of rider, with where each agency explains its fares. */
export function FaresCard({ fares }: { fares: FareInfo }) {
  return (
    <details className="group rounded-2xl border border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" aria-hidden="true">
          <rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6.5 9.5h.01M17.5 14.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span className="flex min-w-0 flex-1 flex-col leading-snug">
          <span className="font-semibold">Fares</span>
          <span className="truncate text-xs text-muted">What one ride costs, by service</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </summary>
      <div className="flex flex-col gap-3 border-t border-line p-4">
        <table className="w-full text-sm">
          <caption className="sr-only">Fare for one ride, by service and kind of rider</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="pb-1.5 font-semibold">
                Service
              </th>
              {FARE_CATEGORIES.map((category) => (
                <th key={category} scope="col" className="pb-1.5 pl-4 text-right font-semibold whitespace-nowrap">
                  {FARE_CATEGORY_NAMES[category]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fares.services.map((service) => (
              <tr key={service.name} className="border-t border-line align-top">
                <th scope="row" className="py-2 text-left font-medium">
                  {service.name}
                </th>
                <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                  {adultFare(service, fares.currency)}
                </td>
                <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                  {cell(service.fare.youth, fares.currency)}
                </td>
                <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                  {cell(service.fare.reduced, fares.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted">
          Fares paid with an ORCA card, read from the agencies' own data. A transfer within {fares.transferMinutes / 60}{' '}
          hours is credited, so the second ride costs only what it adds. Passes, daily caps and cash surcharges are left
          out, so check the agency before you travel.
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {fares.links.map((link) => (
            <li key={link.url}>
              <a
                href={link.url}
                rel="noopener"
                className="inline-flex min-h-8 items-center font-semibold text-accent underline underline-offset-4"
              >
                {link.name} fares
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
