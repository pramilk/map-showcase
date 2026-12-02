import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatHeight } from '../../../shared/path/formatHeight';
import { profileStats } from '../domain/profileStats';
import type { ProfilePoint, ProfileState } from '../hooks/useElevationProfile';
import { ProfileChart } from './ProfileChart';

interface Props {
  state: ProfileState;
  unit: DistanceUnit;
  onHover: (point: ProfilePoint | null) => void;
}

/** Rows of the table view: enough to read the shape without scrolling through every sample. */
const TABLE_ROWS = 11;

export function ElevationSummary({ state, unit, onHover }: Props) {
  if (state.status === 'empty') return null;
  if (state.status === 'loading') return <p className="text-sm text-muted">Loading terrain…</p>;
  if (state.status === 'failed') {
    return (
      <p role="alert" className="text-sm text-route">
        The terrain data could not load. Check your connection, then move a point to try again.
      </p>
    );
  }
  const { profile } = state;
  const stats = profileStats(profile.map((point) => point.elevation));
  if (!stats) return null;
  const single = profile.length === 1;
  const figures = single
    ? [['Elevation', stats.max]]
    : [
        ['Climb', stats.gain],
        ['Descent', stats.loss],
        ['Highest', stats.max],
      ];
  const step = (profile.length - 1) / (TABLE_ROWS - 1);
  const rows = Array.from({ length: TABLE_ROWS }, (_, i) => profile[Math.round(i * step)]);

  return (
    <div className="flex flex-col gap-3">
      <dl className="flex gap-5">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{label}</dt>
            <dd className="font-display text-2xl font-bold tracking-tight tabular-nums">
              {formatHeight(Number(value), unit)}
            </dd>
          </div>
        ))}
      </dl>
      {!single && (
        <>
          <ProfileChart profile={profile} unit={unit} onHover={onHover} />
          <details className="text-sm">
            <summary className="min-h-9 cursor-pointer text-muted">Table of heights</summary>
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th scope="col">Distance</th>
                  <th scope="col">Elevation</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) =>
                  row ? (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a fixed number of static rows
                    <tr key={index} className="border-t border-line">
                      <td>{formatDistance(row.metres, unit)}</td>
                      <td>{formatHeight(row.elevation, unit)}</td>
                    </tr>
                  ) : null,
                )}
              </tbody>
            </table>
          </details>
        </>
      )}
    </div>
  );
}
