/**
 * Gully Labs kit facts (CLAUDE.md "Brand"). The files live byte-identical in packages/assets/brand with SHA256SUMS:
 * never redraw or type the wordmark. Colours are read from the kit files.
 */
export const BRAND = {
  navy: "#0E1C38",
  blue: "#3754A0",
  lightBlue: "#6F8DDF",
  ground: "#F1F3F8",
  tagline: "Web3 & DeFi Development",
  files: { markColor: "mark-color.svg", markReversed: "mark-reversed.svg", wordmarkColor: "wordmark-color.svg", wordmarkReversed: "wordmark-reversed.svg", owlLaptop: "owl-laptop.png", owlThumbsUp: "owl-thumbs-up.png", owlNotebook: "owl-notebook.png" },
} as const;

/** Light and dark token sets used by the editor webview and the desktop UI. */
export const THEME_TOKENS = {
  light: { bg: "#F1F3F8", surface: "#FFFFFF", fg: "#0E1C38", muted: "#4A5778", edge: "#D5DBEA", accent: "#3754A0", onAccent: "#FFFFFF" },
  dark: { bg: "#0B1428", surface: "#0E1C38", fg: "#EEF1F9", muted: "#A6B1CC", edge: "#243459", accent: "#6F8DDF", onAccent: "#0B1428" },
} as const;
