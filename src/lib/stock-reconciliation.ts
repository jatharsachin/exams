// src/lib/stock-reconciliation.ts
/**
 * Strong-room reconciliation.
 *
 * The exam cell must always be able to answer "how many answer sheets are
 * physically in the strong room right now?". This module reconciles the
 * inward register against the handover register:
 *
 *   received − (issued − returned) = expected balance
 *   expected balance − ledger balance = variance (a real discrepancy)
 */

import type { InventoryRecord, StockIssueRecord, StockReceiptRecord } from "./sample-data";
import { safeNum, safeStr } from "./safe";

export interface StockLine {
  itemType: string;
  description: string;
  /** Total inwarded from the university. */
  received: number;
  /** Total handed over to staff for the exam. */
  issued: number;
  /** Handed back unused after the exam. */
  returned: number;
  /** Still with the staff (issued − returned). */
  outWithStaff: number;
  /** Books the blocks actually consumed. */
  used: number;
  /** Damaged / spoiled. */
  spoiled: number;
  /** Balance the ledger claims is in the strong room. */
  ledgerBalance: number;
  /** What SHOULD be in the strong room (received − issued + returned). */
  expectedBalance: number;
  /** expected − ledger (positive = physically more than recorded). */
  variance: number;
  /** Items that must be issued for the live blocks but are short. */
  shortage: number;
  status: "BALANCED" | "SURPLUS" | "SHORTAGE";
}

export interface StockReconciliation {
  lines: StockLine[];
  totalReceived: number;
  totalIssued: number;
  totalReturned: number;
  totalExpected: number;
  totalLedger: number;
  totalVariance: number;
  /** Item types with a physical/recorded discrepancy. */
  discrepancies: number;
  /** Item types short against the live blocks. */
  shortages: number;
}

/** How many of an item the live blocks need (candidates + spare). */
export function requirementFor(
  itemType: string,
  candidates: number,
  blocks: number,
  itemsPerBlock = 0
): number {
  const t = safeStr(itemType).toUpperCase();
  if (t.includes("ANSWER BOOK")) return candidates;
  if (t.includes("BARCODE") || t.includes("STICKER")) return candidates;
  if (t.includes("BLANK") || t.includes("LOOSE")) return candidates;
  if (itemsPerBlock > 0) return blocks * itemsPerBlock;
  return 0;
}

/**
 * Builds the reconciliation.
 * `candidates` and `blocks` describe the live exam so shortages show up.
 */
export function reconcileStock(
  inventory: readonly InventoryRecord[],
  receipts: readonly StockReceiptRecord[],
  issues: readonly StockIssueRecord[],
  candidates = 0,
  blocks = 0
): StockReconciliation {
  const received = new Map<string, number>();
  const issued = new Map<string, number>();
  const returned = new Map<string, number>();

  receipts.forEach((r) =>
    received.set(
      safeStr(r.itemType),
      (received.get(safeStr(r.itemType)) ?? 0) + safeNum(r.quantity)
    )
  );
  issues.forEach((i) => {
    const key = safeStr(i.itemType);
    issued.set(key, (issued.get(key) ?? 0) + safeNum(i.quantity));
    returned.set(key, (returned.get(key) ?? 0) + safeNum(i.returnedQuantity));
  });

  const itemTypes = new Set<string>([
    ...inventory.map((i) => safeStr(i.itemType)),
    ...received.keys(),
    ...issued.keys(),
  ]);

  const lines: StockLine[] = [];
  for (const itemType of itemTypes) {
    if (!itemType) continue;
    const inv = inventory.find((i) => safeStr(i.itemType) === itemType);
    const rec = received.get(itemType) ?? 0;
    const iss = issued.get(itemType) ?? 0;
    const ret = returned.get(itemType) ?? 0;
    const used = safeNum(inv?.used);
    const spoiled = safeNum(inv?.spoiled);
    const ledgerBalance = safeNum(inv?.balanceStock);
    const expectedBalance = rec - iss + ret;
    const variance = expectedBalance - ledgerBalance;
    const required = requirementFor(itemType, candidates, blocks);
    const shortage = Math.max(0, required - expectedBalance);

    lines.push({
      itemType,
      description: safeStr(inv?.description),
      received: rec,
      issued: iss,
      returned: ret,
      outWithStaff: Math.max(0, iss - ret),
      used,
      spoiled,
      ledgerBalance,
      expectedBalance,
      variance,
      shortage,
      status:
        variance > 0 ? "SURPLUS" : variance < 0 ? "SHORTAGE" : "BALANCED",
    });
  }

  lines.sort((a, b) => {
    if (a.status !== b.status) {
      const order = { SHORTAGE: 0, SURPLUS: 1, BALANCED: 2 } as Record<
        StockLine["status"],
        number
      >;
      return order[a.status] - order[b.status];
    }
    return a.itemType.localeCompare(b.itemType);
  });

  return {
    lines,
    totalReceived: lines.reduce((s, l) => s + l.received, 0),
    totalIssued: lines.reduce((s, l) => s + l.issued, 0),
    totalReturned: lines.reduce((s, l) => s + l.returned, 0),
    totalExpected: lines.reduce((s, l) => s + l.expectedBalance, 0),
    totalLedger: lines.reduce((s, l) => s + l.ledgerBalance, 0),
    totalVariance: lines.reduce((s, l) => s + l.variance, 0),
    discrepancies: lines.filter((l) => l.variance !== 0).length,
    shortages: lines.filter((l) => l.shortage > 0).length,
  };
}
