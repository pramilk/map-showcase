import { useCallback, useEffect, useState } from 'react';
import type { PlaceRepository } from './PlaceRepository';
import type { NewPlace, SavedPlace } from './SavedPlace';

/** The saved places and the ways to change them. `problem` says why a change did not take. */
export function useSavedPlaces(repository: PlaceRepository) {
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const apply = useCallback(async (change: () => Promise<SavedPlace[]>) => {
    try {
      setPlaces(await change());
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => {
    void apply(() => repository.list());
  }, [apply, repository]);

  return {
    places,
    problem,
    save: useCallback((added: readonly NewPlace[]) => apply(() => repository.save(added)), [apply, repository]),
    remove: useCallback((id: string) => apply(() => repository.remove(id)), [apply, repository]),
    clear: useCallback(() => apply(() => repository.clear()), [apply, repository]),
  };
}
