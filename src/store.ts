// Likes, saves and interests. They live only in this browser's localStorage.
import { useSyncExternalStore } from 'react';
import { emptyProfile, learn, type Profile, type RankItem, type Signal } from './rec.ts';

type Marks = Record<string, { day: string; at: number }>;
export interface State {
  profile: Profile;
  likes: Marks;
  saves: Marks;
  hidden: Marks;
  opened: Marks;
  shown: Record<string, number>;
  onboarded: boolean;
}

const KEY = 'ari:v1';
const MAX = 4000;
const fresh = (): State => ({ profile: emptyProfile(Date.now()), likes: {}, saves: {}, hidden: {}, opened: {}, shown: {}, onboarded: false });

function read(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s?.profile?.v !== 1) return fresh();
    const { channels, ...profile } = s.profile; // areas were called channels at first
    return { ...fresh(), ...s, profile: { ...profile, areas: profile.areas ?? channels ?? {} } };
  } catch {
    return fresh();
  }
}

let state = read();
const listeners = new Set<() => void>();
const newest = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).slice(-MAX));

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, opened: newest(state.opened), shown: newest(state.shown) }));
  } catch {
    // Private mode or full storage: still works for this visit
  }
  listeners.forEach((l) => l());
}
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = read();
  listeners.forEach((l) => l());
});

export const getState = () => state;
export const useStore = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), getState);

const teach = (item: RankItem, s: Signal, dir: 1 | -1 = 1) => learn(state.profile, item, s, Date.now(), dir);

export function toggle(kind: 'likes' | 'saves' | 'hidden', item: RankItem) {
  const signal: Signal = kind === 'likes' ? 'like' : kind === 'saves' ? 'save' : 'dislike';
  const marks = { ...state[kind] };
  const on = !marks[item.slug];
  if (on) marks[item.slug] = { day: item.day, at: Date.now() };
  else delete marks[item.slug];
  set({ [kind]: marks, profile: teach(item, signal, on ? 1 : -1) });
}
export function markOpened(item: RankItem) {
  if (state.opened[item.slug]) return;
  set({ opened: { ...state.opened, [item.slug]: { day: item.day, at: Date.now() } }, profile: teach(item, 'open') });
}
/** Moves the reader's marks when a post gets a new id, for example once a paper appears on arXiv. */
export function renamed(from: string, to: RankItem) {
  const patch: Partial<State> = {};
  for (const kind of ['likes', 'saves', 'hidden', 'opened'] as const) {
    const { [from]: mark, ...rest } = state[kind];
    if (mark) patch[kind] = { ...rest, [to.slug]: rest[to.slug] ?? { ...mark, day: to.day } };
  }
  if (Object.keys(patch).length) set(patch);
}
export const markRead = (item: RankItem) => set({ profile: teach(item, 'read') });
export const markShown = (slugs: string[]) => {
  const shown = { ...state.shown };
  for (const s of slugs) shown[s] = (shown[s] ?? 0) + 1;
  set({ shown });
};
export const setInterests = (interests: string[]) => set({ onboarded: true, profile: { ...state.profile, interests } });
export const reset = () => set({ ...fresh(), likes: state.likes, saves: state.saves });
