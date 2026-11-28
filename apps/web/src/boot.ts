import { use, type CSSProperties } from 'react';
import { load, type Bootstrap, type Card, type Category, type StoriesRes } from './api';
import { framesOf, type ViewRing } from './stories';

// Bootstrap is fetched once (and preloaded by index.html). These hooks read it via use(); derived lookups
// are memoised per response object, so a render never rebuilds them.

export const useBoot = () => use(load<Bootstrap>('/v1/bootstrap'));

const byIdCache = new WeakMap<Bootstrap, Map<number, Category>>();
export function useCategories(): Map<number, Category> {
  const boot = useBoot();
  let map = byIdCache.get(boot);
  if (!map) byIdCache.set(boot, (map = new Map(boot.categories.map((c) => [c.id, c]))));
  return map;
}

export const topLevel = (boot: Bootstrap) => boot.categories.filter((c) => !c.parentId);

/**
 * Top-level categories in menu order, each with its subcategories. The API's flat list is sorted by
 * sort order across ALL levels, so subcategories are interleaved with other parents; group them here.
 */
export type CategoryGroup = { top: Category; children: Category[] };
const treeCache = new WeakMap<Bootstrap, CategoryGroup[]>();
export function useCategoryTree(): CategoryGroup[] {
  const boot = useBoot();
  let tree = treeCache.get(boot);
  if (!tree) {
    tree = topLevel(boot).map((top) => ({ top, children: boot.categories.filter((c) => c.parentId === top.id) }));
    treeCache.set(boot, tree);
  }
  return tree;
}

/**
 * Story rings for the rail and the viewer, in category-menu order with rings that have real stories (new
 * releases) first. Without stories a ring shows its top sites when auto stories are on, or is left out.
 */
const ringCache = new WeakMap<StoriesRes, { rings: ViewRing[]; pool: Card[] }>();
function useStories() {
  const boot = useBoot();
  const raw = use(load<StoriesRes>('/v1/stories'));
  let v = ringCache.get(raw);
  if (!v) {
    const order = new Map(boot.categories.map((c, i) => [c.id, i]));
    const sorted = raw.rings.filter((r) => order.has(r.categoryId)).sort((a, b) => order.get(a.categoryId)! - order.get(b.categoryId)!);
    const rings = sorted
      .map((r): ViewRing => ({ categoryId: r.categoryId, frames: framesOf(r, raw.autoFill), releases: r.stories.length > 0, cover: r.stories.find((s) => s.poster)?.poster ?? null }))
      .filter((r) => r.frames.length > 0)
      .sort((a, b) => Number(b.releases) - Number(a.releases)); // stable: category order inside each group
    v = { rings, pool: sorted.flatMap((r) => r.sites) };
    ringCache.set(raw, v);
  }
  return v;
}
export const useRings = (): ViewRing[] => useStories().rings;
/** Top sites of every category (already loaded with the stories): the "Surprise me" reel. */
export const useSitePool = (): Card[] => useStories().pool;

/** CSS custom properties in a style prop (React's types only know standard properties). */
export const vars = (v: Record<string, string>) => v as CSSProperties;
