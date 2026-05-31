import { useEffect, useState } from 'react';
import { useMapStore } from '@/store/modules/map';

export function usePreloadMapData(destinationId?: string): boolean {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!destinationId) return () => { cancelled = true; };

    const startTimer = setTimeout(() => {
      if (!cancelled) setLoading(true);
    }, 0);

    useMapStore
      .getState()
      .preloadDestinationData(destinationId)
      .finally(() => {
        clearTimeout(startTimer);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [destinationId]);

  return Boolean(destinationId) && loading;
}
