import type { PointerEvent, ReactNode } from 'react';
import { m, useReducedMotion, useSpring } from 'motion/react';
import { Icon } from './Icon';

// The "Support us" look, shared by every entry point (nav, bottom tabs, hero, footer, menus, Support page):
// a beating heart and pink → gold shimmering text. Animations live in index.css (.heartbeat, .shiny-text,
// .shine, .btn-love) and stop for visitors who prefer reduced motion. Support buttons are also Magnetic.

/** Spread on a Support call-out to make clicks on it burst into pink/gold sparks (one app-wide <ClickSpark>). */
export const sparkle = { 'data-love-spark': '' };
export const SPARK_TRIGGER = '[data-love-spark]';
/** Spark colours: the --love palette as literal colours (canvas can't read CSS variables); visible on every theme. */
export const LOVE_SPARKS = ['#ff4d8d', '#ffc24d', '#ff7a45'];

/** Beating heart. Pink by default; `inherit` takes the surrounding text colour (for coloured buttons). */
export function BeatingHeart({ size = 18, inherit = false, className = '' }: { size?: number; inherit?: boolean; className?: string }) {
  return <Icon name="heart" size={size} filled className={`heartbeat shrink-0 ${inherit ? '' : 'text-love'} ${className}`} />;
}

/** Shimmering pink → gold gradient text. */
export const ShinyText = ({ children }: { children: ReactNode }) => <span className="shiny-text">{children}</span>;

// Soft and a little bouncy: the button glides after the cursor, then wobbles home when it leaves.
const SPRING = { stiffness: 260, damping: 16, mass: 0.6 };

/**
 * Magnetic hover for Support buttons: the button eases toward the mouse while the pointer is over it (or within
 * `reach` px of it), then springs back when it leaves.
 * The outer span is the hit area and never moves, so the button can't "run away" from the pointer.
 * Mouse only (phones have no hover), and off for reduced motion.
 */
export function Magnetic({ children, strength = 0.35, max = 14, reach = 0 }: {
  children: ReactNode; strength?: number; max?: number; reach?: number;
}) {
  const reduce = useReducedMotion();
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);
  const clamp = (v: number) => Math.max(-max, Math.min(max, v));

  const move = (e: PointerEvent<HTMLSpanElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(clamp((e.clientX - (r.left + r.width / 2)) * strength));
    y.set(clamp((e.clientY - (r.top + r.height / 2)) * strength));
  };
  const reset = () => { x.set(0); y.set(0); };

  return (
    // padding + negative margin = a bigger hit area with no layout shift
    <span className="inline-flex" style={{ padding: reach, margin: -reach }} onPointerMove={move} onPointerLeave={reset}>
      <m.span className="inline-flex" style={{ x, y }}>{children}</m.span>
    </span>
  );
}
