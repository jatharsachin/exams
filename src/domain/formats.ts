// src/domain/formats.ts
/**
 * Indian display formats: DD/MM/YYYY dates in Asia/Kolkata, ₹ with Indian
 * digit grouping, and amounts in words. Storage remains ISO / plain numbers.
 */

const IST = "Asia/Kolkata";

/** DD/MM/YYYY for an ISO date string or a Date (converted to IST). */
export function formatDateIN(input: string | Date): string {
  if (typeof input === "string") {
    // Calendar dates (YYYY-MM-DD) are already timezone-free: reverse them.
    const m = input.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return input;
    return formatDateIN(parsed);
  }
  if (Number.isNaN(input.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(input);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")}`;
}

/** DD/MM/YYYY -> YYYY-MM-DD (null when invalid). */
export function parseDateIN(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** HH:mm (24h) in Asia/Kolkata for an instant. */
export function formatTimeIN(input: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(input);
}

/** ₹ with Indian digit grouping, e.g. ₹12,34,567.50 */
export function formatINR(amount: number, withSymbol = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const grouped = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
  return withSymbol ? `₹${grouped}` : grouped;
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitWords(n: number): string {
  if (n < 20) return ONES[n];
  const digit = n % 10;
  return `${TENS[Math.floor(n / 10)]}${digit ? ` ${ONES[digit]}` : ""}`;
}

function threeDigitWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigitWords(rest));
  return parts.join(" ");
}

/** "Rupees One Lakh Twenty Three Thousand ... and Fifty Paise Only". */
export function amountInWordsINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  const groups: string[] = [];
  let rest = rupees;
  const crore = Math.floor(rest / 10_000_000);
  rest %= 10_000_000;
  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  const thousand = Math.floor(rest / 1000);
  rest %= 1000;

  if (crore) groups.push(`${threeDigitWords(crore)} Crore`);
  if (lakh) groups.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) groups.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest) groups.push(threeDigitWords(rest));

  const rupeeWords = groups.length ? groups.join(" ") : "Zero";
  const paiseWords = paise ? ` and ${twoDigitWords(paise)} Paise` : "";
  return `Rupees ${rupeeWords}${paiseWords} Only`;
}
