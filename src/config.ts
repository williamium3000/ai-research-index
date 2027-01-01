import en from './locales/en.json';

export const SITE = 'AI Research Index';
export const REPO = 'https://github.com/williamium3000/ai-research-index';
export const AREAS = Object.keys(en.areaNames); // build-index warns when the post format has an area without a name here

export const RANGES = [
  { id: 'day', days: 1 },
  { id: 'week', days: 7 },
  { id: 'month', days: 30 },
  { id: 'all', days: Infinity },
] as const;
export type RangeId = (typeof RANGES)[number]['id'];
