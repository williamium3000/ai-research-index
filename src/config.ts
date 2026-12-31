import channels from '../shared/channels.json';

export const SITE = 'AI Research Index';
export const REPO = 'https://github.com/williamium3000/ai-research-index';
export const CHANNELS: { id: string; name: string }[] = channels;
export const channelName = (id: string) => CHANNELS.find((c) => c.id === id)?.name ?? '其他';

export const RANGES = [
  { id: 'day', name: '今天', days: 1 },
  { id: 'week', name: '本周', days: 7 },
  { id: 'month', name: '本月', days: 30 },
] as const;
export type RangeId = (typeof RANGES)[number]['id'];
