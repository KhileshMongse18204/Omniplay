// Neo-brutalist cursors: arrow (everywhere), hand (anything clickable) and I-beam (typing). Same recipe as
// .btn-accent: accent fill, thick outline and hard offset shadow both in the theme's line colour (light on
// the dark themes, black on Cream), so the cursor always has a visible edge against the page.
// Cursor images can't read CSS variables, so the SVGs are built here from the live theme and exposed as
// --cur-arrow / --cur-hand / --cur-text (used in index.css). Re-run whenever the theme or accent changes.

const INK = '#0b0b0f'; // inner details (finger gaps): they sit on the bright accent fill
const SHADOW = 2.5; // hard shadow offset, px

// 32×32 drawings; hotspots are where the click lands.
const ARROW = { d: 'M3 2V23.5L8.6 18.2L12.4 26.8L16.4 25L12.7 16.6H20.2Z', hot: [3, 2] };
const HAND = {
  // Index finger up, three knuckles, thumb on the left.
  d: 'M10 17V4.5A2.5 2.5 0 0 1 15 4.5V12A1.75 1.75 0 0 1 18.5 12V13A1.75 1.75 0 0 1 22 13V14A1.75 1.75 0 0 1 25.5 14V21.5'
    + 'C25.5 25.6 22.6 28.5 18.5 28.5H15C12 28.5 10.2 27.2 8.9 25.1L5 18.9A1.9 1.9 0 0 1 8 16.6L10 19Z',
  extra: 'M15 12V16.5M18.5 13V16.5M22 14V17', // finger gaps
  hot: [12, 2],
};
const IBEAM = { d: 'M9 3H23V7H18.5V25H23V29H9V25H13.5V7H9Z', hot: [16, 16] };

type Shape = { d: string; extra?: string; hot: number[] };

function svgOf(shape: Shape, fill: string, line: string) {
  const body = `<path d="${shape.d}" transform="translate(${SHADOW} ${SHADOW})" fill="${line}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="${shape.d}" fill="${fill}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>`
    + (shape.extra ? `<path d="${shape.extra}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`;
}

/** The three cursor SVGs for a fill (accent) and line colour (outline + shadow). Pure: also used to preview them. */
export const cursorSvgs = (fill: string, line: string) => ({
  arrow: svgOf(ARROW, fill, line), hand: svgOf(HAND, fill, line), text: svgOf(IBEAM, fill, line),
});

const css = (svg: string, shape: Shape, fallback: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${shape.hot[0]} ${shape.hot[1]}, ${fallback}`;

/** Builds the three cursors from the current theme (data-theme + --accent on <html>) and installs them. */
export function applyCursors() {
  const root = document.documentElement;
  const vars = getComputedStyle(root);
  const accent = vars.getPropertyValue('--accent').trim() || '#b6ff3b';
  const line = vars.getPropertyValue('--line').trim() || '#f4f1ea';
  const svgs = cursorSvgs(accent, line);
  root.style.setProperty('--cur-arrow', css(svgs.arrow, ARROW, 'auto'));
  root.style.setProperty('--cur-hand', css(svgs.hand, HAND, 'pointer'));
  root.style.setProperty('--cur-text', css(svgs.text, IBEAM, 'text'));
}
