// Everything the viewer works out from one input: read it, apply the fixes, count it and write it out again.
import {
  type CollectionSummary,
  type FeatureCollection,
  summarizeCollection,
  type TransformOptions,
  transformCollection,
} from '../../../shared/geodata/geoGeometry';
import { type GeoFormat, readGeoInput } from '../../../shared/geodata/geoReaders';
import { type GeoIssue, validateCollection } from '../../../shared/geodata/geoValidate';
import { type GeoOutputFormat, writeGeoOutput } from '../../../shared/geodata/geoWriters';
import type { ToolResult } from '../../../shared/geodata/toolResult';

export interface GeoRequest {
  text: string;
  format: GeoFormat | 'auto';
  fixes: TransformOptions;
  output: GeoOutputFormat;
}

export interface GeoAnalysis {
  /** The format the input was read as. */
  format: GeoFormat;
  /** The data with the fixes applied: what is drawn and written out. */
  collection: FeatureCollection;
  summary: CollectionSummary;
  /** Problems with the input as written. */
  issues: GeoIssue[];
  /** Geometry problems left after the fixes; null when no fix is on. */
  remaining: GeoIssue[] | null;
  written: { text: string; notes: string[] };
}

export const hasFixes = ({ swap, repair, decimals }: TransformOptions): boolean => swap || repair || decimals !== null;

export function analyzeGeo({ text, format, fixes, output }: GeoRequest): ToolResult<GeoAnalysis> {
  const read = readGeoInput(text, format);
  if (!read.ok) return read;
  const { collection, issues, geometryPaths } = read.value;
  const fixed = transformCollection(collection, fixes);
  const pathOf = (index: number) => geometryPaths[index] ?? `feature ${index + 1}`;
  const written = writeGeoOutput(fixed, output);
  return {
    ok: true,
    value: {
      format: read.value.format,
      collection: fixed,
      summary: summarizeCollection(fixed),
      issues,
      remaining: hasFixes(fixes) ? validateCollection(fixed, pathOf) : null,
      written: { text: written.text, notes: written.notes },
    },
  };
}
