import React, { createContext, useContext, useEffect, useState } from 'react';

export type BoardTheme = 'default' | 'classic-wood';

const THEME_STORAGE_KEY = 'queendex_theme';

interface ThemeContextValue {
  theme: BoardTheme;
  isWood: boolean;
  setTheme: (theme: BoardTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'default',
  isWood: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<BoardTheme>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'classic-wood' || saved === 'default') {
        return saved;
      }
    } catch {
      // Ignore storage access failures
    }
    return 'default';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'classic-wood') {
      root.classList.add('theme-wood');
    } else {
      root.classList.remove('theme-wood');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access failures
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'default' ? 'classic-wood' : 'default'));
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isWood: theme === 'classic-wood',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
