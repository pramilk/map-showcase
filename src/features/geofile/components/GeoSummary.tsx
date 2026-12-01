import { GEO_FORMAT_LABELS } from '../../../shared/geodata/geoReaders';
import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatArea } from '../../../shared/path/formatArea';
import type { GeoAnalysis } from '../domain/analyzeGeo';
import { describeKinds } from '../domain/describeFeature';

/** What was read, in a glance, and whether anything is wrong with it. */
export function GeoSummary({ analysis, unit }: { analysis: GeoAnalysis; unit: DistanceUnit }) {
  const { format, summary, issues } = analysis;
  const { featureCount, typeCounts, totalLength, totalArea } = summary;
  return (
    <div className="rounded-xl bg-tint px-4 py-3 text-sm">
      <p className="flex items-baseline justify-between gap-2">
        <strong className="font-display text-xl font-bold tracking-tight">
          {featureCount.toLocaleString('en-US')} {featureCount === 1 ? 'feature' : 'features'}
        </strong>
        <span className={`shrink-0 font-semibold ${issues.length === 0 ? 'text-priority' : 'text-route'}`}>
          {issues.length === 0 ? 'No problems' : `${issues.length} ${issues.length === 1 ? 'problem' : 'problems'}`}
        </span>
      </p>
      <p className="text-muted">
        {[
          GEO_FORMAT_LABELS[format],
          describeKinds(typeCounts),
          totalLength > 0 && `${formatDistance(totalLength, unit)} of line`,
          totalArea > 0 && formatArea(totalArea, unit),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </div>
  );
}
