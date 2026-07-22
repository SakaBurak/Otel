"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { BackgroundTheme } from "./cityTheme";
import { resolveCityTheme } from "./cityTheme";

interface BackgroundThemeContextValue {
  theme: BackgroundTheme;
  setTheme: (theme: BackgroundTheme) => void;
  /** Sehir adindan temayi cozup ayarlar. */
  setThemeFromCity: (city: string) => void;
}

const BackgroundThemeContext = createContext<BackgroundThemeContextValue | null>(null);

export function BackgroundThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<BackgroundTheme>("default");

  const setThemeFromCity = useCallback((city: string) => {
    setTheme(resolveCityTheme(city));
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, setThemeFromCity }),
    [theme, setThemeFromCity],
  );

  return (
    <BackgroundThemeContext.Provider value={value}>{children}</BackgroundThemeContext.Provider>
  );
}

export function useBackgroundTheme(): BackgroundThemeContextValue {
  const ctx = useContext(BackgroundThemeContext);
  if (!ctx) {
    // Provider yoksa g\u00fcvenli varsayilan (\u00f6r. test/SSR sinirlari).
    return { theme: "default", setTheme: () => {}, setThemeFromCity: () => {} };
  }
  return ctx;
}
