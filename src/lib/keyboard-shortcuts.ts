// src/lib/keyboard-shortcuts.ts
/**
 * Keyboard shortcuts of the examination terminal.
 * Single definition list — the guide modal renders it, tests guard it, and
 * the page keydown handler implements exactly these keys.
 */

export interface KeyboardShortcut {
  /** Key combo shown in the guide, e.g. "Ctrl + K". */
  keys: string;
  /** What the shortcut does. */
  action: string;
  /** Where it applies, if not everywhere. */
  scope?: string;
}

export const SHORTCUTS: KeyboardShortcut[] = [
  { keys: "Ctrl + K", action: "Focus the universal search bar (students, staff, subjects)" },
  { keys: "Ctrl + /", action: "Open the Student Seat Finder kiosk (PRN lookup)" },
  { keys: "Ctrl + S", action: "Save everything to the database now" },
  { keys: "?", action: "Open this shortcuts guide", scope: "Outside a text field" },
  { keys: "Esc", action: "Close the topmost dialog, report or menu" },
];
