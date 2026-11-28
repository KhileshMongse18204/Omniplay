import type { Card, StoriesRes, Story, StoryType } from './api';
import { local } from './store';

// Story helpers shared by the rail and the viewer. The admin's live preview (apps/admin/src/story.ts) uses the
// same labels and wording: keep the two in sync.

export type Frame =
  | { kind: 'story'; key: string; story: Story }
  | { kind: 'site'; key: string; card: Card };
/** releases: the ring has staff-written stories. cover: the first story poster, shown inside the ring. */
export type ViewRing = { categoryId: number; frames: Frame[]; releases: boolean; cover: string | null };

export const STORY_TYPES: Record<StoryType, { icon: string; label: string; verb: string }> = {
  movie: { icon: '🎬', label: 'Movie', verb: 'Watch' },
  series: { icon: '📺', label: 'Series', verb: 'Watch' },
  game: { icon: '🎮', label: 'Game', verb: 'Play' },
  anime: { icon: '🌸', label: 'Anime', verb: 'Watch' },
  music: { icon: '🎵', label: 'Music', verb: 'Listen' },
  book: { icon: '📚', label: 'Book', verb: 'Read' },
  other: { icon: '✨', label: 'New', verb: 'Open' },
};

/** Button text: the story's own, or "Watch on Tubi", "Play on itch.io"… */
export const ctaText = (s: Pick<Story, 'cta' | 'type' | 'siteTitle'>) =>
  s.cta || (s.type === 'other' ? `Open ${s.siteTitle}` : `${STORY_TYPES[s.type].verb} on ${s.siteTitle}`);

/**
 * Release badge. A release date wins over the coming-soon flag, so a "coming soon" story turns into
 * "Out today" / "Out now" on its date without anyone editing it.
 */
export function releaseLabel(s: Pick<Story, 'releaseDate' | 'comingSoon'>, now = new Date()): { text: string; sub?: string; soon: boolean } {
  if (!s.releaseDate) return s.comingSoon ? { text: 'Coming soon', soon: true } : { text: 'Out now', soon: false };
  const [y, m, d] = s.releaseDate.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const date = day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(y !== now.getFullYear() ? { year: 'numeric' } : {}) });
  if (days > 0) return { text: `Coming ${date}`, sub: days === 1 ? 'tomorrow' : `in ${days} days`, soon: true };
  if (days === 0) return { text: 'Out today', soon: false };
  return { text: 'Out now', sub: days >= -60 ? `since ${date}` : undefined, soon: false };
}

/** A ring's frames: its stories, or (auto stories) its top sites. Site frames share one "seen" key per ring. */
export function framesOf(r: StoriesRes['rings'][number], autoFill: boolean): Frame[] {
  if (r.stories.length) return r.stories.map((story) => ({ kind: 'story', key: `s${story.id}`, story }));
  return autoFill ? r.sites.map((card) => ({ kind: 'site', key: `c${r.categoryId}`, card })) : [];
}

// Seen frames, remembered on this device: a ring lights up again when a new story is added to it.
const SEEN = 'omni:seen-stories';
export const seenKeys = () => new Set(local.get<string[]>(SEEN, []));
export function markSeen(key: string) {
  const keys = local.get<string[]>(SEEN, []);
  if (!keys.includes(key)) local.set(SEEN, [...keys, key].slice(-400));
}
export const firstUnseen = (ring: ViewRing) => Math.max(0, ring.frames.findIndex((f) => !seenKeys().has(f.key)));
