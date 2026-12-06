/// <reference lib="webworker" />
// src/workers/compute.worker.ts
/**
 * Heavy computation worker (D7).
 *
 * Seating generation, remuneration totals and stock reconciliation run here so
 * the exam-day UI never freezes on 10k+ candidates. Progress is posted between
 * work units; the caller can terminate the worker to cancel.
 */

import {
  generateSeatingArrangement,
  type ClassroomCapacity,
  type StudentCandidate,
} from "@/lib/seating-engine";
import { computeRemunerationSummary } from "@/lib/remuneration";
import { reconcileStock } from "@/lib/stock-reconciliation";
import type {
  DutyAssignmentRecord,
  InventoryRecord,
  MasterStaff,
  RemunerationRateMaster,
  StockIssueRecord,
  StockReceiptRecord,
} from "@/lib/sample-data";

export type ComputeTask = "seating" | "remuneration" | "reconciliation";

export interface ComputeRequest {
  id: string;
  task: ComputeTask;
  payload: unknown;
}

export type ComputeResponse =
  | { id: string; type: "progress"; progress: number; message?: string }
  | { id: string; type: "done"; result: unknown }
  | { id: string; type: "error"; message: string };

export interface SeatingPayload {
  students: StudentCandidate[];
  rooms: ClassroomCapacity[];
  startBlockNumber?: number;
  options?: {
    maxCandidatesPerBlock?: number;
    subjectCodes?: string[];
    seatLeftoverAlone?: boolean;
  };
}

export interface RemunerationPayload {
  staff: MasterStaff[];
  duties: DutyAssignmentRecord[];
  rates: RemunerationRateMaster[];
}

export interface ReconciliationPayload {
  inventory: InventoryRecord[];
  receipts: StockReceiptRecord[];
  issues: StockIssueRecord[];
  candidates?: number;
  blocks?: number;
}

const post = (message: ComputeResponse) => self.postMessage(message);

self.onmessage = (event: MessageEvent<ComputeRequest>) => {
  const { id, task, payload } = event.data;
  try {
    post({ id, type: "progress", progress: 5, message: `Starting ${task}` });
    if (task === "seating") {
      const input = payload as SeatingPayload;
      post({ id, type: "progress", progress: 20, message: "Grouping candidates" });
      const result = generateSeatingArrangement(
        input.students,
        input.rooms,
        input.startBlockNumber ?? 1,
        input.options ?? {}
      );
      post({ id, type: "progress", progress: 95, message: "Finishing blocks" });
      post({ id, type: "done", result });
      return;
    }
    if (task === "remuneration") {
      const input = payload as RemunerationPayload;
      post({ id, type: "progress", progress: 40, message: "Computing bills" });
      const result = computeRemunerationSummary(input.staff, input.duties, input.rates);
      post({ id, type: "done", result });
      return;
    }
    const input = payload as ReconciliationPayload;
    post({ id, type: "progress", progress: 40, message: "Reconciling stock" });
    const result = reconcileStock(
      input.inventory,
      input.receipts,
      input.issues,
      input.candidates ?? 0,
      input.blocks ?? 0
    );
    post({ id, type: "done", result });
  } catch (error) {
    post({
      id,
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
