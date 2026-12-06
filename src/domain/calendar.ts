// src/domain/calendar.ts
/** College calendar: holidays and non-working days. */

import { z } from "zod";
import { IdSchema, IsoDateSchema, TextSchema } from "./common";

export const HolidayTypeSchema = z.enum(["PUBLIC", "COLLEGE", "EXAM", "OTHER"]);
export type HolidayType = z.infer<typeof HolidayTypeSchema>;

export const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  PUBLIC: "Public Holiday",
  COLLEGE: "College Holiday",
  EXAM: "Examination Day",
  OTHER: "Other",
};

export const HolidaySchema = z.object({
  id: IdSchema,
  date: IsoDateSchema,
  name: TextSchema,
  type: HolidayTypeSchema.default("OTHER"),
  description: z.string().trim().optional(),
});
export type Holiday = z.infer<typeof HolidaySchema>;

export function isHoliday(holidays: readonly Holiday[], date: string): boolean {
  return holidays.some((h) => h.date === date);
}

export function holidaysBetween(
  holidays: readonly Holiday[],
  fromDate: string,
  toDate: string
): Holiday[] {
  return holidays
    .filter((h) => h.date >= fromDate && h.date <= toDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}
