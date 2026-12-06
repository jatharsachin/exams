// src/lib/label-language.ts
/**
 * English / Marathi label toggle.
 *
 * Only *labels* are translated. Identifiers and statutory text (PRN, seat
 * numbers, subject codes, SPPU print headings) are never passed through this
 * helper, so they stay exactly as stored.
 */

import { useSyncExternalStore } from "react";

export type LabelLang = "en" | "mr";

export interface Bilingual {
  en: string;
  mr?: string;
}

/** Marathi when selected AND a Marathi label exists; English otherwise. */
export function pickLabel(label: Bilingual, lang: LabelLang): string {
  if (lang === "mr" && label.mr?.trim()) return label.mr;
  return label.en;
}

/** The secondary label shown next to the primary one (empty when equal). */
export function secondaryLabel(label: Bilingual, lang: LabelLang): string {
  const primary = pickLabel(label, lang);
  const other = lang === "mr" ? label.en : label.mr ?? "";
  return other === primary ? "" : other;
}

let current: LabelLang = "en";
const listeners = new Set<() => void>();

export function getLabelLang(): LabelLang {
  return current;
}

export function setLabelLang(lang: LabelLang): void {
  if (lang === current) return;
  current = lang;
  for (const listener of listeners) listener();
}

export function subscribeLabelLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLabelLang(): LabelLang {
  return useSyncExternalStore(subscribeLabelLang, getLabelLang, () => "en" as LabelLang);
}
