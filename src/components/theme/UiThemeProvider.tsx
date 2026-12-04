"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { GlobalUiTheme } from "@/lib/data/billing-settings";
import { resolveBrandPreset } from "@/lib/theme/brand-presets";

interface UiThemeContextValue {
  uiTheme: GlobalUiTheme;
  setUiTheme: (theme: GlobalUiTheme) => void;
  brandColor: string;
  setBrandColor: (hex: string) => void;
}

const UiThemeContext = createContext<UiThemeContextValue>({
  uiTheme: "classic",
  setUiTheme: () => {},
  brandColor: "#4F46E5",
  setBrandColor: () => {},
});

const STORAGE_KEY = "shunystays_ui_theme";

export function UiThemeProvider({
  initialTheme = "classic",
  initialBrandColor = "#4F46E5",
  children,
}: {
  initialTheme?: GlobalUiTheme;
  initialBrandColor?: string;
  children: React.ReactNode;
}) {
  const [uiTheme, setUiThemeState] = useState<GlobalUiTheme>(initialTheme);
  const [brandColor, setBrandColor] = useState<string>(initialBrandColor);

  useEffect(() => {
    setUiThemeState(initialTheme);
    try {
      window.localStorage.setItem(STORAGE_KEY, initialTheme);
    } catch {}
  }, [initialTheme]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-ui-theme", uiTheme);
    document.body?.setAttribute("data-ui-theme", uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const preset = resolveBrandPreset(brandColor);
    const root = document.documentElement;
    root.style.setProperty("--brand-primary", preset.primary);
    root.style.setProperty("--brand-deep", preset.deep);
    root.style.setProperty("--brand-soft", preset.soft);
    root.style.setProperty("--brand-rgb", preset.rgb);
  }, [brandColor]);

  const setUiTheme = (next: GlobalUiTheme) => {
    setUiThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-ui-theme", next);
      document.body?.setAttribute("data-ui-theme", next);
    }
  };

  return (
    <UiThemeContext.Provider value={{ uiTheme, setUiTheme, brandColor, setBrandColor }}>
      {children}
    </UiThemeContext.Provider>
  );
}

export function useUiTheme() {
  return useContext(UiThemeContext);
}

export function BrandColorSync({ color }: { color?: string | null }) {
  const { setBrandColor } = useUiTheme();

  useEffect(() => {
    if (color) {
      setBrandColor(color);
    } else {
      setBrandColor("#4F46E5");
    }
    return () => {
      setBrandColor("#4F46E5");
    };
  }, [color, setBrandColor]);

  return null;
}
