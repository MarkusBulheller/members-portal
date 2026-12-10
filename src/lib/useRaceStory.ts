import { useEffect, useState } from 'react';
import type { RaceStory } from '../types/raceResult';

/** Loads the race story of a result (by id or share token). Null while loading, on failure, and for races
 * without live data: the page simply leaves the chart out. `load` must be a stable function. */
export function useRaceStory(
  key: string | undefined,
  load: (key: string) => Promise<{ story: RaceStory | null }>,
): RaceStory | null {
  const [loaded, setLoaded] = useState<{ key: string; story: RaceStory | null } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    load(key)
      .then((data) => {
        if (!cancelled) setLoaded({ key, story: data.story });
      })
      .catch((err: unknown) => console.error('Failed to load the race story', err));
    return () => {
      cancelled = true;
    };
  }, [key, load]);
  return loaded && loaded.key === key ? loaded.story : null;
}
