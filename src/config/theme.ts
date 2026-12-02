/**
 * Centralized Modular Theme Tokens
 *
 * Visual styles map directly to CSS custom properties declared in src/app/globals.css.
 * Updating palette, typography, radius, or density requires changing only these tokens.
 */
export interface ThemeTokens {
  readonly palette: {
    readonly canvas: string;
    readonly surface: string;
    readonly surfaceMuted: string;
    readonly ink: string;
    readonly inkMuted: string;
    readonly primary: string;
    readonly primaryForeground: string;
    readonly accent: string;
    readonly accentForeground: string;
    readonly border: string;
    readonly success: string;
    readonly warning: string;
    readonly danger: string;
  };
  readonly typography: {
    readonly sansVar: string;
    readonly monoVar: string;
  };
  readonly layout: {
    readonly containerMax: string;
    readonly radiusSm: string;
    readonly radiusMd: string;
    readonly radiusLg: string;
  };
}

export const THEME_TOKENS: ThemeTokens = {
  palette: {
    canvas: "var(--bg-canvas)",
    surface: "var(--bg-surface)",
    surfaceMuted: "var(--bg-surface-muted)",
    ink: "var(--text-primary)",
    inkMuted: "var(--text-secondary)",
    primary: "var(--brand-primary)",
    primaryForeground: "var(--brand-primary-foreground)",
    accent: "var(--brand-accent)",
    accentForeground: "var(--brand-accent-foreground)",
    border: "var(--border-default)",
    success: "var(--status-success)",
    warning: "var(--status-warning)",
    danger: "var(--status-danger)",
  },
  typography: {
    sansVar: "var(--font-geist-sans)",
    monoVar: "var(--font-geist-mono)",
  },
  layout: {
    containerMax: "80rem",
    radiusSm: "var(--radius-sm)",
    radiusMd: "var(--radius-md)",
    radiusLg: "var(--radius-lg)",
  },
} as const;
