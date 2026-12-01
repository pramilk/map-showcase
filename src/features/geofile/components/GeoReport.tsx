import type { TransformOptions } from '../../../shared/geodata/geoGeometry';
import { GEO_FORMAT_LABELS } from '../../../shared/geodata/geoReaders';
import { type GeoIssue, REPAIRABLE_CODES } from '../../../shared/geodata/geoValidate';
import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatArea } from '../../../shared/path/formatArea';
import type { GeoAnalysis } from '../domain/analyzeGeo';

const MAX_ISSUES_SHOWN = 50;
/** Rounding choices, with the ground each keeps. */
const DECIMALS = [
  [7, '1 cm'],
  [6, '10 cm'],
  [5, '1 m'],
  [4, '10 m'],
  [3, '100 m'],
] as const;

const count = (n: number, one: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;

function Issue({ path, message, severity, code }: GeoIssue) {
  return (
    <li className="border-t border-line py-1.5 first:border-t-0">
      <span className={`font-semibold ${severity === 'error' ? 'text-route' : ''}`}>{path || 'Whole file'}</span>
      <span className="text-muted">
        {' '}
        {message}
        {REPAIRABLE_CODES.has(code) && ' “Repair shapes” fixes this.'}
      </span>
    </li>
  );
}

interface Props {
  analysis: GeoAnalysis;
  unit: DistanceUnit;
  fixes: TransformOptions;
  onFixes: (fixes: TransformOptions) => void;
}

/** What was read, what is wrong with it, and what can be fixed. */
export function GeoReport({ analysis, unit, fixes, onFixes }: Props) {
  const { format, summary, issues, remaining } = analysis;
  const kinds = Object.entries(summary.typeCounts).map(([type, n]) => `${n.toLocaleString('en-US')} ${type}`);
  return (
    <section aria-label="Report" className="flex flex-col gap-3 text-sm">
      <div className="rounded-xl bg-tint px-4 py-3">
        <p className="font-display text-xl font-bold tracking-tight">{count(summary.featureCount, 'feature')}</p>
        <p className="text-muted">
          {[
            GEO_FORMAT_LABELS[format],
            kinds.join(', '),
            count(summary.positionCount, 'position'),
            summary.totalLength > 0 && `${formatDistance(summary.totalLength, unit)} of line`,
            summary.totalArea > 0 && `${formatArea(summary.totalArea, unit)} of area`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {issues.length === 0 ? (
        <p className="font-semibold text-priority">No problems found.</p>
      ) : (
        <details open={issues.length <= 3}>
          <summary className="min-h-10 cursor-pointer font-semibold text-route">
            {count(issues.length, 'problem')} in the data
          </summary>
          <ul className="max-h-48 overflow-y-auto break-words">
            {issues.slice(0, MAX_ISSUES_SHOWN).map((issue, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: findings have no identity and are never reordered
              <Issue key={i} {...issue} />
            ))}
          </ul>
          {issues.length > MAX_ISSUES_SHOWN && (
            <p className="text-muted">…and {(issues.length - MAX_ISSUES_SHOWN).toLocaleString('en-US')} more.</p>
          )}
        </details>
      )}
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <legend className="mb-1 text-xs font-semibold tracking-[0.08em] text-muted uppercase">Fixes</legend>
        <label className="flex min-h-10 items-center gap-2" title="For data written latitude first">
          <input
            type="checkbox"
            className="size-4.5 accent-accent"
            checked={fixes.swap}
            onChange={(event) => onFixes({ ...fixes, swap: event.target.checked })}
          />
          Swap lat and lon
        </label>
        <label
          className="flex min-h-10 items-center gap-2"
          title="Closes open rings, drops repeated points and winds rings as RFC 7946 asks"
        >
          <input
            type="checkbox"
            className="size-4.5 accent-accent"
            checked={fixes.repair}
            onChange={(event) => onFixes({ ...fixes, repair: event.target.checked })}
          />
          Repair shapes
        </label>
        <label className="flex min-h-10 items-center gap-2">
          Round to
          <select
            aria-label="Coordinate decimals"
            className="min-h-10 rounded-lg border border-line bg-panel px-2"
            value={fixes.decimals ?? ''}
            onChange={(event) =>
              onFixes({ ...fixes, decimals: event.target.value === '' ? null : Number(event.target.value) })
            }
          >
            <option value="">no rounding</option>
            {DECIMALS.map(([places, ground]) => (
              <option key={places} value={places}>
                {places} decimals ({ground})
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      {remaining && (
        <p role="status" className={remaining.length === 0 ? 'text-priority' : 'text-route'}>
          {remaining.length === 0
            ? 'With these fixes, every shape check passes.'
            : `${count(remaining.length, 'shape problem')} left: ${remaining[0]?.message ?? ''}`}
        </p>
      )}
    </section>
  );
}
