/**
 * The three app styles a project can start with. Each sets the same tokens
 * the starter CSS reads, for light and for dark, so every block follows the
 * style without changes. Colors are picked for WCAG AA contrast in both themes.
 */
import type { AppStyle } from '../stack';

export interface StyleDef {
  id: AppStyle;
  label: string;
  /** Theme the app opens in before the visitor picks one. */
  firstTheme: 'light' | 'dark';
  fonts: string;
  swatches: { light: string[]; dark: string[] };
  light: Record<string, string>;
  dark: Record<string, string>;
  shared: Record<string, string>;
}

const FONT_INTER = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", "Cascadia Code", ui-monospace, monospace';

export const STYLES: Record<AppStyle, StyleDef> = {
  clean: {
    id: 'clean',
    label: 'Clean SaaS',
    firstTheme: 'light',
    fonts: 'family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500',
    swatches: { light: ['#f7f8fa', '#ffffff', '#2563eb', '#111827'], dark: ['#0b1120', '#111827', '#60a5fa', '#f3f4f6'] },
    shared: { '--font-sans': FONT_INTER, '--font-display': FONT_INTER, '--font-accent': FONT_INTER, '--font-mono': FONT_MONO, '--r-sm': '6px', '--r-md': '8px', '--r-lg': '12px', '--r-xl': '16px' },
    light: {
      '--gc-bg': '#f7f8fa', '--gc-surface': '#ffffff', '--gc-surface-2': '#f1f3f6', '--gc-surface-3': '#e5e8ee', '--gc-border': '#e2e5ea', '--gc-border-strong': '#c4cad3',
      '--gc-text': '#111827', '--gc-text-2': '#1f2937', '--gc-muted': '#4b5563', '--gc-dim': '#5f6775',
      '--gc-primary': '#2563eb', '--gc-primary-hover': '#1d4ed8', '--gc-on-primary': '#ffffff', '--gc-accent': '#c2410c', '--gc-on-accent': '#ffffff',
      '--gc-ok': '#047857', '--gc-warn': '#92400e', '--gc-bad': '#b91c1c', '--gc-ring': '0 0 0 3px rgba(37, 99, 235, 0.3)',
    },
    dark: {
      '--gc-bg': '#0b1120', '--gc-surface': '#111827', '--gc-surface-2': '#1a2234', '--gc-surface-3': '#243047', '--gc-border': '#263148', '--gc-border-strong': '#3a4763',
      '--gc-text': '#f3f4f6', '--gc-text-2': '#e5e7eb', '--gc-muted': '#a3abb8', '--gc-dim': '#8f99a8',
      '--gc-primary': '#60a5fa', '--gc-primary-hover': '#93c5fd', '--gc-on-primary': '#0b1120', '--gc-accent': '#fb923c', '--gc-on-accent': '#1f0c00',
      '--gc-ok': '#34d399', '--gc-warn': '#fbbf24', '--gc-bad': '#f87171', '--gc-ring': '0 0 0 3px rgba(96, 165, 250, 0.35)',
    },
  },
  console: {
    id: 'console',
    label: 'Dark Console',
    firstTheme: 'dark',
    fonts: 'family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600',
    swatches: { light: ['#f5f5fa', '#ffffff', '#6d28d9', '#0f766e'], dark: ['#0d0b14', '#15121f', '#a78bfa', '#2dd4bf'] },
    shared: { '--font-sans': FONT_INTER, '--font-display': FONT_INTER, '--font-accent': FONT_MONO, '--font-mono': FONT_MONO, '--r-sm': '8px', '--r-md': '12px', '--r-lg': '16px', '--r-xl': '20px' },
    light: {
      '--gc-bg': '#f5f5fa', '--gc-surface': '#ffffff', '--gc-surface-2': '#efeef6', '--gc-surface-3': '#e4e2ef', '--gc-border': '#e0deeb', '--gc-border-strong': '#c2bed6',
      '--gc-text': '#15131f', '--gc-text-2': '#25223a', '--gc-muted': '#514c66', '--gc-dim': '#615c78',
      '--gc-primary': '#6d28d9', '--gc-primary-hover': '#5b21b6', '--gc-on-primary': '#ffffff', '--gc-accent': '#0f766e', '--gc-on-accent': '#ffffff',
      '--gc-ok': '#0f766e', '--gc-warn': '#92400e', '--gc-bad': '#b42318', '--gc-ring': '0 0 0 3px rgba(109, 40, 217, 0.3)',
    },
    dark: {
      '--gc-bg': '#0d0b14', '--gc-surface': '#15121f', '--gc-surface-2': '#1c1829', '--gc-surface-3': '#262136', '--gc-border': '#2b2640', '--gc-border-strong': '#403a5a',
      '--gc-text': '#ece9f5', '--gc-text-2': '#d9d4e8', '--gc-muted': '#a9a2c0', '--gc-dim': '#958ead',
      '--gc-primary': '#a78bfa', '--gc-primary-hover': '#c4b5fd', '--gc-on-primary': '#160a33', '--gc-accent': '#2dd4bf', '--gc-on-accent': '#04201d',
      '--gc-ok': '#2dd4bf', '--gc-warn': '#fbbf24', '--gc-bad': '#f87171', '--gc-ring': '0 0 0 3px rgba(167, 139, 250, 0.4)',
    },
  },
  editorial: {
    id: 'editorial',
    label: 'Warm Editorial',
    firstTheme: 'light',
    fonts: 'family=Inter:wght@400;500;600;700&family=Source+Serif+4:wght@500;600;700&family=JetBrains+Mono:wght@400;500',
    swatches: { light: ['#faf7f2', '#fffdf9', '#c2410c', '#1c1917'], dark: ['#171412', '#1f1b18', '#fb923c', '#f5efe6'] },
    shared: { '--font-sans': FONT_INTER, '--font-display': '"Source Serif 4", Georgia, "Times New Roman", serif', '--font-accent': FONT_INTER, '--font-mono': FONT_MONO, '--r-sm': '0px', '--r-md': '0px', '--r-lg': '0px', '--r-xl': '0px' },
    light: {
      '--gc-bg': '#faf7f2', '--gc-surface': '#fffdf9', '--gc-surface-2': '#f3eee6', '--gc-surface-3': '#e9e2d6', '--gc-border': '#e6dfd3', '--gc-border-strong': '#bdb09c',
      '--gc-text': '#1c1917', '--gc-text-2': '#292524', '--gc-muted': '#57534e', '--gc-dim': '#655e56',
      '--gc-primary': '#b43c0a', '--gc-primary-hover': '#9a3412', '--gc-on-primary': '#ffffff', '--gc-accent': '#3f6212', '--gc-on-accent': '#ffffff',
      '--gc-ok': '#3f6212', '--gc-warn': '#92400e', '--gc-bad': '#b91c1c', '--gc-ring': '0 0 0 3px rgba(180, 60, 10, 0.3)',
    },
    dark: {
      '--gc-bg': '#171412', '--gc-surface': '#1f1b18', '--gc-surface-2': '#27221e', '--gc-surface-3': '#322c27', '--gc-border': '#3a332d', '--gc-border-strong': '#5a5047',
      '--gc-text': '#f5efe6', '--gc-text-2': '#e7dfd3', '--gc-muted': '#b8ad9e', '--gc-dim': '#a3988a',
      '--gc-primary': '#fb923c', '--gc-primary-hover': '#fdba74', '--gc-on-primary': '#1f0c00', '--gc-accent': '#a3e635', '--gc-on-accent': '#152000',
      '--gc-ok': '#a3e635', '--gc-warn': '#fbbf24', '--gc-bad': '#f87171', '--gc-ring': '0 0 0 3px rgba(251, 146, 60, 0.4)',
    },
  },
};

const block = (sel: string, vars: Record<string, string>) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`;

/** The style's tokens as CSS, written after the base tokens in src/styles.css. */
export function styleCss(id: AppStyle): string {
  const st = STYLES[id];
  return [`/* App style: ${st.label}. Change the values here to restyle every block. */`, block(':root', { ...st.shared, ...st.light }), block('[data-theme="dark"]', st.dark)].join('\n');
}
