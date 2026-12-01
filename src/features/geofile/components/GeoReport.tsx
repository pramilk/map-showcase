import type { TransformOptions } from '../../../shared/geodata/geoGeometry';
import { type GeoIssue, REPAIRABLE_CODES } from '../../../shared/geodata/geoValidate';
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
    <li className="border-t border-line py-2 first:border-t-0">
      <span className={`block font-semibold ${severity === 'error' ? 'text-route' : ''}`}>{path || 'Whole file'}</span>
      <span className="text-muted">
        {message}
        {REPAIRABLE_CODES.has(code) && ' “Repair shapes” fixes this.'}
      </span>
    </li>
  );
}

interface Props {
  analysis: GeoAnalysis;
  fixes: TransformOptions;
  onFixes: (fixes: TransformOptions) => void;
}

/** What is wrong with the data, and what can be done about it. */
export function GeoReport({ analysis, fixes, onFixes }: Props) {
  const { issues, remaining } = analysis;
  const check = 'size-4.5 shrink-0 accent-accent';
  const row = 'flex min-h-11 cursor-pointer items-center gap-2.5';
  return (
    <div className="flex flex-col gap-3 text-sm">
      {issues.length === 0 ? (
        <p className="text-muted">The data passes every check of the GeoJSON standard.</p>
      ) : (
        <>
          <ul aria-label="Problems" className="break-words">
            {issues.slice(0, MAX_ISSUES_SHOWN).map((issue, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: findings have no identity and are never reordered
              <Issue key={i} {...issue} />
            ))}
          </ul>
          {issues.length > MAX_ISSUES_SHOWN && (
            <p className="text-muted">…and {(issues.length - MAX_ISSUES_SHOWN).toLocaleString('en-US')} more.</p>
          )}
        </>
      )}
      <fieldset className="flex flex-col border-t border-line pt-2">
        <legend className="sr-only">Fixes</legend>
        <label className={row}>
          <input
            type="checkbox"
            aria-label="Swap lat and lon"
            className={check}
            checked={fixes.swap}
            onChange={(event) => onFixes({ ...fixes, swap: event.target.checked })}
          />
          <span>
            Swap lat and lon <span className="text-muted">for data written latitude first</span>
          </span>
        </label>
        <label className={row}>
          <input
            type="checkbox"
            aria-label="Repair shapes"
            className={check}
            checked={fixes.repair}
            onChange={(event) => onFixes({ ...fixes, repair: event.target.checked })}
          />
          <span>
            Repair shapes <span className="text-muted">close rings, fix their winding</span>
          </span>
        </label>
        <label className="flex min-h-11 items-center justify-between gap-2">
          Round coordinates
          <select
            aria-label="Coordinate decimals"
            className="min-h-10 rounded-lg border border-line bg-panel px-2"
            value={fixes.decimals ?? ''}
            onChange={(event) =>
              onFixes({ ...fixes, decimals: event.target.value === '' ? null : Number(event.target.value) })
            }
          >
            <option value="">No</option>
            {DECIMALS.map(([places, ground]) => (
              <option key={places} value={places}>
                {places} places ({ground})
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
    </div>
  );
}
