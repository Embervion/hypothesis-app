"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" storageKey="hypothesis-theme" defaultTheme="light" enableSystem={false}>
      {children}
    </NextThemesProvider>
  );
}


