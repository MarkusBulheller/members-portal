import { useEffect, useState } from 'react';
import { raceResultsApi } from './api/raceResults';
import type { StintReport } from '../types/raceResult';

/** Loads the stint report of a result (members only). Null while loading, on failure, and for races without
 * live data: the page simply leaves the section out. */
export function useStintReport(id: string | undefined): StintReport | null {
  const [loaded, setLoaded] = useState<{ id: string; report: StintReport | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    raceResultsApi
      .stintReport(id)
      .then((data) => {
        if (!cancelled) setLoaded({ id, report: data.report });
      })
      .catch((err: unknown) => console.error('Failed to load the stint report', err));
    return () => {
      cancelled = true;
    };
  }, [id]);
  return loaded && loaded.id === id ? loaded.report : null;
}
