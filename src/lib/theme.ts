export const THEME_STORAGE_KEY = 'theme'

export type Theme = 'light' | 'dark'

// Regra única do tema: o valor salvo vence; sem valor válido, segue o sistema.
export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme {
  if (stored === 'light' || stored === 'dark') return stored
  return prefersDark ? 'dark' : 'light'
}

// Script inline do <head>: roda antes da pintura e deve espelhar resolveTheme.
// Sem import, sem arrow function e sem let/const, porque vai como texto puro para o navegador.
export const themeInitScript = `(function () {
  try {
    var stored = null;
    try {
      stored = window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    } catch (e) {
      stored = null;
    }
    var prefersDark = false;
    if (window.matchMedia) {
      prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    var dark;
    if (stored === 'light' || stored === 'dark') {
      dark = stored === 'dark';
    } else {
      dark = prefersDark;
    }
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();`
