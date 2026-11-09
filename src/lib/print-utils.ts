// src/lib/print-utils.ts
/**
 * Print footer helpers — every printed report carries WHEN it was printed
 * and WHO printed it, bottom-right, on every page.
 */

/** "09 Nov 2026, 02:15 PM" — compact en-IN stamp for print footers. */
export function formatPrintTimestamp(date: Date = new Date()): string {
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/** Single-line footer text printed bottom-right on every report page. */
export function printFooterText(
  printedAt: Date,
  printedBy?: string
): string {
  const base = `Printed on ${formatPrintTimestamp(printedAt)}`;
  return printedBy ? `${base} • ${printedBy}` : base;
}
