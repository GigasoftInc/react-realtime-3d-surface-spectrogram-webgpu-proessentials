import { createContext, useContext } from 'react';

/** The colors of the charts. */
export const THEMES = {
  Dark: { background: '#000000', text: '#dce2e8', mark: '#ffffff', line: '#ffb03a' },
  Light: { background: '#ffffff', text: '#1c2630', mark: '#d6006c', line: '#d6006c' },
} as const;

export type Theme = typeof THEMES[keyof typeof THEMES];

const ThemeContext = createContext<Theme>(THEMES.Dark);

export const ThemeProvider = ThemeContext.Provider;

export function useTheme() {
  return useContext(ThemeContext);
}
