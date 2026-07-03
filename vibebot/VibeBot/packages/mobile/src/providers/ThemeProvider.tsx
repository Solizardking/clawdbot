/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║  VibeBot Theme Provider                                                       ║
 * ║  Provides theme colors and styles for the mobile app                          ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import React, { createContext, useContext, useState } from 'react';

// VibeBot color palette
export const colors = {
  // Primary colors
  primary: '#00d9ff',      // Cyan
  secondary: '#ff6b6b',    // Red/Pink
  accent: '#fbbf24',       // Yellow
  purple: '#a855f7',       // Purple

  // Background colors
  background: '#16213e',   // Dark blue
  card: '#1a1a2e',        // Slightly lighter
  cardBorder: '#2a2a4e',  // Card border

  // Text colors
  text: '#ffffff',
  textSecondary: '#888888',
  textMuted: '#666666',

  // Status colors
  success: '#22c55e',
  error: '#ef4444',
  warning: '#f59e0b',

  // Transparent colors
  overlay: 'rgba(0, 0, 0, 0.5)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const typography = {
  h1: {
    fontSize: 32,
    fontWeight: 'bold' as const,
  },
  h2: {
    fontSize: 24,
    fontWeight: 'bold' as const,
  },
  h3: {
    fontSize: 20,
    fontWeight: 'bold' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: 'normal' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: 'normal' as const,
  },
};

interface ThemeContextType {
  colors: typeof colors;
  spacing: typeof spacing;
  borderRadius: typeof borderRadius;
  typography: typeof typography;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(true); // Default to dark theme

  const toggleTheme = () => {
    setIsDark(prev => !prev);
  };

  return (
    <ThemeContext.Provider
      value={{
        colors,
        spacing,
        borderRadius,
        typography,
        isDark,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
