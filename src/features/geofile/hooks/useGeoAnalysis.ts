import { useEffect, useState } from 'react';
import type { GeoAnalysis, GeoRequest } from '../domain/analyzeGeo';
import type { GeoReading } from '../services/GeoAnalyzer';

/** Waits for typing to pause before reading. */
const DELAY_MS = 250;

export interface GeoState {
  /** The last successful reading of the present input; it may be of older fixes while a new one is made. */
  analysis: GeoAnalysis | null;
  reading: boolean;
  problem: string | null;
}

export function useGeoAnalysis(request: GeoRequest, reader: GeoReading): GeoState {
  const { text, format, fixes, output } = request;
  const { swap, repair, decimals } = fixes;
  const [result, setResult] = useState<{ text: string; analysis: GeoAnalysis | null; problem: string | null }>();
  const [reading, setReading] = useState(false);

  useEffect(() => {
    if (!text.trim()) {
      setReading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setReading(true);
      try {
        const wanted = { text, format, fixes: { swap, repair, decimals }, output };
        const answer = await reader.analyze(wanted, controller.signal);
        if (controller.signal.aborted) return;
        setResult(
          answer.ok ? { text, analysis: answer.value, problem: null } : { text, analysis: null, problem: answer.error },
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        setResult({ text, analysis: null, problem: error instanceof Error ? error.message : String(error) });
      }
      setReading(false);
    }, DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [text, format, swap, repair, decimals, output, reader]);

  const current = text.trim() && result?.text === text ? result : undefined;
  return { analysis: current?.analysis ?? null, reading, problem: current?.problem ?? null };
}
