export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'rh-theme';

/**
 * Runs inline in <head> before first paint, so the page never flashes the wrong theme.
 * Kept as a plain string: it executes before React exists.
 */
export const themeScript = `(function(){try{var k='${THEME_KEY}';var c=localStorage.getItem(k)||'system';var d=c==='dark'||(c==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.remove('light','dark');r.classList.add(d?'dark':'light');r.dataset.theme=c;}catch(e){document.documentElement.classList.add('dark');}})();`;

export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  const dark =
    choice === 'dark' ||
    (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.remove('light', 'dark');
  root.classList.add(dark ? 'dark' : 'light');
  root.dataset.theme = choice;
}
