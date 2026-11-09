// src/lib/csv-export.ts
/**
 * Universal CSV export helper.
 *
 * Any register or table in the app can be downloaded as a UTF-8 CSV with a
 * BOM so Excel opens Devanagari names without mojibake. Values follow RFC
 * 4180 quoting, so commas, quotes and newlines inside fields are safe.
 */

export type CsvValue = string | number | boolean | null | undefined;

export function escapeCsvCell(value: CsvValue): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Serialises rows + headers to a CSV string (always ends with a newline). */
export function toCsv(
  headers: string[],
  rows: Array<Array<CsvValue>>
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) lines.push(row.map(escapeCsvCell).join(","));
  return lines.join("\r\n") + "\r\n";
}

/**
 * Builds a CSV from an array of records using the given column map.
 * Column values are read with a dotted key or a getter function.
 */
export function recordsToCsv<T>(
  records: readonly T[],
  columns: Array<{ header: string; get: (row: T) => CsvValue }>
): string {
  return toCsv(
    columns.map((c) => c.header),
    records.map((row) => columns.map((c) => c.get(row)))
  );
}

/** Downloads a CSV string in the browser (no-op on the server). */
export function downloadCsv(filename: string, csv: string): void {
  if (typeof document === "undefined") return;
  // BOM so Excel decodes the file as UTF-8 (Devanagari names stay intact).
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
