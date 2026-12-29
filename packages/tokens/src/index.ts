/** Token values for the UI Studio mixed look, mirrored from tokens.css for code that needs them in JS. */
export const tokens = {
  light: { bg: '#f6f5f1', surface: '#ffffff', text: '#16161a', muted: '#57565c', primary: '#2747f5', accent: '#c2410c', ok: '#0a7d55', warn: '#9a5b00', bad: '#c42020' },
  dark: { bg: '#111113', surface: '#18181b', text: '#f3f2ed', muted: '#a3a2a8', primary: '#7b93ff', accent: '#ff8a57', ok: '#45d39a', warn: '#f3c552', bad: '#ff7070' },
  font: { sans: '"Inter", system-ui, sans-serif', mono: '"JetBrains Mono", ui-monospace, monospace' },
  radius: { sm: 6, md: 8, lg: 12, xl: 16 },
} as const;
export type ThemeName = keyof Pick<typeof tokens, 'light' | 'dark'>;
