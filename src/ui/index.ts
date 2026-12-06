// src/ui/index.ts
/**
 * SPPU EMS design system.
 *
 * Import from "@/ui" in new screens. Existing screens may keep importing the
 * older ScreenKit primitives; both share the same Tailwind theme, so they look
 * identical while the migration happens screen by screen.
 */

import "./tokens.css";

export * from "./primitives";
export * from "./layout";
export * from "./overlays";
export * from "./data-table";
export { useVirtualRows } from "./use-virtual-rows";
export type { VirtualRows, VirtualRowsOptions } from "./use-virtual-rows";
