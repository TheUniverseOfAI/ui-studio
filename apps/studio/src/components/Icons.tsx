/** A small inline icon set: 16px, stroke icons, no icon font needed. */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 16): SVGProps<SVGSVGElement> => ({ width: size, height: size, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false });

const make = (d: string | string[]) =>
  function Icon({ size, ...rest }: P) {
    return (
      <svg {...base(size)} {...rest}>
        {(Array.isArray(d) ? d : [d]).map((p, i) => (
          <path key={i} d={p} />
        ))}
      </svg>
    );
  };

export const IconGrid = make(['M2.5 2.5h4v4h-4z', 'M9.5 2.5h4v4h-4z', 'M2.5 9.5h4v4h-4z', 'M9.5 9.5h4v4h-4z']);
export const IconCode = make(['M5.5 4.5 2 8l3.5 3.5', 'M10.5 4.5 14 8l-3.5 3.5']);
export const IconBlocks = make(['M2.5 2.5h5v5h-5z', 'M2.5 10h11', 'M2.5 13h8', 'M10 3h3.5', 'M10 6h3.5']);
export const IconPipeline = make(['M4 4a1.5 1.5 0 1 0 0-.01', 'M12 8a1.5 1.5 0 1 0 0-.01', 'M4 12a1.5 1.5 0 1 0 0-.01', 'M5.5 4.5 10.5 7.5', 'M5.5 11.5 10.5 8.5']);
export const IconChecklist = make(['M2.5 4l1.5 1.5L6.5 3', 'M2.5 9l1.5 1.5L6.5 8', 'M8.5 4.5h5', 'M8.5 9.5h5', 'M2.5 13h11']);
export const IconHealth = make('M1.5 8.5h3l2-5 3 9 2-4h3');
export const IconRelease = make(['M8 13.5v-11', 'M4 6.5l4-4 4 4']);
export const IconSettings = make(['M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4']);
export const IconPlus = make(['M8 3v10', 'M3 8h10']);
export const IconBack = make('M10 3 5 8l5 5');
export const IconSearch = make(['M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'M10.8 10.8 14 14']);
export const IconSun = make(['M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1']);
export const IconMoon = make('M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z');
export const IconPlay = make('M4.5 3v10l8-5z');
export const IconTrash = make(['M2.5 4.5h11', 'M6 4.5V3h4v1.5', 'M4 4.5l.7 9h6.6l.7-9']);
export const IconUp = make('M4 10l4-4 4 4');
export const IconDown = make('M4 6l4 4 4-4');
export const IconChevron = make('M6 4l4 4-4 4');
export const IconMore = make(['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01']);
export const IconFile = make(['M4 1.5h5l3 3v10H4z', 'M9 1.5v3h3']);
export const IconFolder = make('M1.5 4V13h13V5.5H8L6.5 4z');
export const IconDrag = make(['M6 4h.01', 'M10 4h.01', 'M6 8h.01', 'M10 8h.01', 'M6 12h.01', 'M10 12h.01']);
export const IconClose = make(['M4 4l8 8', 'M12 4l-8 8']);
export const IconEye = make(['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z', 'M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z']);
export const IconPointer = make('M3 2.5l9 4.5-4 1-1 4z');
export const IconCopy = make(['M5.5 5.5h8v8h-8z', 'M10.5 5.5v-3h-8v8h3']);
export const IconUndo = make(['M5 3.5 2 6.5l3 3', 'M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7']);
export const IconRedo = make(['M11 3.5l3 3-3 3', 'M13.5 6.5H6a3.5 3.5 0 0 0 0 7h3']);
export const IconPage = make(['M4 1.5h8v13H4z', 'M6 5h4', 'M6 8h4', 'M6 11h2']);

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--gc-surface-3)" />
      <rect x="5" y="5" width="6" height="6" rx="2" fill="#2747f5" />
      <rect x="13" y="5" width="6" height="6" rx="2" fill="#0a7d55" />
      <rect x="5" y="13" width="14" height="6" rx="2" fill="#c2410c" />
    </svg>
  );
}
export const IconDownload = make(['M8 2.5v8', 'M4.5 7 8 10.5 11.5 7', 'M2.5 13.5h11']);
export const IconUpload = make(['M8 10.5v-8', 'M4.5 6 8 2.5 11.5 6', 'M2.5 13.5h11']);
