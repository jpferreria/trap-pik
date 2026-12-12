import type { CityDataset, DrivingSide } from '../../types/game';
import manifest from './manifest.json';
import phBgc from './ph-bgc.json';

export interface CitySummary {
  id: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  drivingSide: DrivingSide;
}

export const DEFAULT_CITY_ID = 'ph-bgc';
export const DEFAULT_CITY = phBgc as unknown as CityDataset;
export const CITY_LIST: CitySummary[] = manifest as CitySummary[];

const cityLoaders = import.meta.glob<{ default: CityDataset }>([
  './*.json',
  '!./manifest.json',
]);

const cityCache = new Map<string, CityDataset>([[DEFAULT_CITY_ID, DEFAULT_CITY]]);

export function getCitySummary(id: string): CitySummary {
  return CITY_LIST.find((c) => c.id === id) ?? CITY_LIST[0];
}

export async function loadCityById(id: string): Promise<CityDataset> {
  const cached = cityCache.get(id);
  if (cached) return cached;

  const loader = cityLoaders[`./${id}.json`];
  if (!loader) return DEFAULT_CITY;

  const mod = await loader();
  const dataset = (mod.default ?? mod) as unknown as CityDataset;
  cityCache.set(id, dataset);
  return dataset;
}
