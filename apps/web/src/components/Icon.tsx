// Inline SVG icons: a few path strings in the bundle instead of an icon font or a request per icon.
const paths = {
  home: 'M3 10.5 12 3l9 7.5V21h-6.5v-6h-5v6H3z',
  play: 'M7 4.5v15l12.5-7.5z', // the logo mark + loading splash
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8',
  grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.8-1.8 0-1-.8-1.4-.8-2.3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3zM7.5 12h.01M9.5 7.5h.01M14.5 7.5h.01',
  dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
  flag: 'M5 21V4h12l-2.5 4.5L17 13H5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  close: 'M5 5l14 14M19 5 5 19',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  fire: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.7 3-5.6 3.7-9.3 2.3 1.4 3.3 3.6 3.3 5.6 1-.6 1.6-1.6 1.8-2.9 2 1.6 3.2 4 3.2 6.6 0 3.6-2.6 6.2-5.5 6.2z',
  heart: 'M12 20s-7.5-4.6-8.6-9.6C2.6 6.9 4.8 4.5 7.6 4.5c1.9 0 3.4 1 4.4 2.6 1-1.6 2.5-2.6 4.4-2.6 2.8 0 5 2.4 4.2 5.9C19.5 15.4 12 20 12 20z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  check: 'M4.5 12.5l5 5L19.5 7',
  chevron: 'M6 9l6 6 6-6',
  mail: 'M3 5h18v14H3zM3.5 6l8.5 7 8.5-7',
  shield: 'M12 3l8 3v6c0 4.6-3.4 8.3-8 9-4.6-.7-8-4.4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5h.01',
  plus: 'M12 5v14M5 12h14',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3.8 9.5 7 12 7zm0 0s1.5-4 4-3.2S14.5 7 12 7z',
  phone: 'M7 2h10v20H7zM11 18h2',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, filled = false, className = '' }: { name: IconName; size?: number; filled?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter">
      <path d={paths[name]} />
    </svg>
  );
}
