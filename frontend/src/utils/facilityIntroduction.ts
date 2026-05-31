import type { Facility } from '../types';
import tsinghuaFacilityIntroductions from '../data/tsinghuaFacilityIntroductions.json';

type IntroDataset = {
  destinationId: string;
  byFacilityId: Record<string, string>;
};

const INTRO_DATASET = tsinghuaFacilityIntroductions as IntroDataset;

export function getFacilityIntroduction(params: {
  destinationId?: string;
  facility: Pick<Facility, 'id'>;
}): { content: string; fromLibrary: boolean } | null {
  const { destinationId, facility } = params;
  if (!destinationId || destinationId !== INTRO_DATASET.destinationId) return null;
  const content = INTRO_DATASET.byFacilityId[facility.id];
  if (!content) return null;
  return { content, fromLibrary: true };
}
