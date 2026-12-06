// src/components/sections/reports/SessionLifecyclePanel.tsx
"use client";

/**
 * Exam-session lifecycle (C5) on the repository.
 *
 * Shows the ten-stage SPPU exam cycle for the selected session with its
 * checklist (owner, due date, blockers, completion %), lets the clerk tick or
 * waive items, advance a stage (master-completeness gate) and close the
 * session into a read-only archive. Every action is persisted through
 * `src/data/cycle.ts`, so it is revision-checked and audited.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardList,
  Lock,
  PlayCircle,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  EXAM_STAGE_ORDER,
  stageBlockers,
  stageCompletion,
  type ExamCyclePlan,
} from "@/domain/exam-cycle";
import { EXAM_STAGE_LABELS } from "@/domain/academic";
import { useRepositoryQuery } from "@/data/hooks";
import { getRepository } from "@/data";
import {
  advanceCycle,
  closeAndArchiveCycle,
  ensureCyclePlan,
  loadCyclePlan,
  toggleCycleItem,
  waiveCycleItem,
} from "@/data/cycle";
import type { Actor, EntityRow } from "@/data/repository";
import { Section, btn } from "@/components/ui/ScreenKit";

const ACTOR: Actor = { name: "Exam Clerk", role: "Exam Clerk" };

interface SessionRow extends EntityRow {
  label?: string;
  academicYear?: string;
  startDate?: string;
  stage?: string;
  closedAt?: string;
}

export default function SessionLifecyclePanel() {
  const sessions = useRepositoryQuery<SessionRow>("examSession", {
    limit: 100,
    sort: { field: "startDate", direction: "desc" },
  });
  const rows = useMemo(() => sessions?.rows ?? [], [sessions]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [plan, setPlan] = useState<ExamCyclePlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiveFor, setWaiveFor] = useState<string | null>(null);
  const [waiveReason, setWaiveReason] = useState("");

  useEffect(() => {
    if (!sessionId && rows.length > 0) setSessionId(String(rows[0].id));
  }, [rows, sessionId]);

  const session = rows.find((r) => String(r.id) === sessionId) ?? null;
  const readOnly =
    !!session && (session.stage === "CLOSED" || !!session.closedAt);

  const refresh = useCallback(async () => {
    if (!sessionId) {
      setPlan(null);
      return;
    }
    setPlan(await loadCyclePlan(getRepository(), sessionId));
  }, [sessionId]);

  useEffect(() => {
    setError(null);
    setWaiveFor(null);
    void refresh();
  }, [refresh]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  const startPlan = () =>
    run(async () => {
      if (!session) return;
      const actor = ACTOR;
      await ensureCyclePlan(
        getRepository(),
        {
          id: String(session.id),
          startDate: String(session.startDate ?? ""),
        },
        actor
      );
    });

  const toggle = (itemId: string, done: boolean) =>
    run(async () => {
      if (!plan) return;
      await toggleCycleItem(getRepository(), plan, itemId, done, ACTOR);
    });

  const waive = (itemId: string) =>
    run(async () => {
      if (!plan) return;
      await waiveCycleItem(getRepository(), plan, itemId, waiveReason, ACTOR);
      setWaiveFor(null);
      setWaiveReason("");
    });

  const advance = () =>
    run(async () => {
      if (!plan) return;
      const result = await advanceCycle(getRepository(), plan, ACTOR);
      if (result.error) setError(result.error);
    });

  const close = () => {
    if (!plan) return;
    if (!window.confirm("Close this exam session? It becomes a read-only archive.")) return;
    void run(async () => {
      const result = await closeAndArchiveCycle(getRepository(), plan, ACTOR);
      if (result.error) setError(result.error);
    });
  };

  const currentStage = plan?.stage;
  const currentItems = plan?.checklist.filter((i) => i.stage === currentStage) ?? [];
  const blockers = plan ? stageBlockers(plan) : [];
  const completion = plan ? stageCompletion(plan) : 0;

  return (
    <Section
      title="Exam Session Lifecycle"
      icon={<ClipboardList size={13} />}
      subtitle="Planning → … → Closed, with checklist, owners, due dates and stage lock"
      actions={
        session ? (
          <select
            value={sessionId ?? ""}
            onChange={(e) => setSessionId(e.target.value)}
            className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-navy-900"
            aria-label="Exam session"
          >
            {rows.map((row) => (
              <option key={String(row.id)} value={String(row.id)}>
                {String(row.label ?? row.academicYear ?? row.id)} · {String(row.stage ?? "PLANNING")}
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      {rows.length === 0 ? (
        <p className="text-[11px] text-slate-500 py-4 text-center">
          No exam session yet. Create one in Masters → Academic Structure first.
        </p>
      ) : !plan ? (
        <div className="flex flex-wrap items-center justify-between gap-2 py-2">
          <p className="text-[11px] text-slate-600">
            This session has no lifecycle plan yet. Starting one creates the
            standard checklist with owners and due dates; nothing is deleted.
          </p>
          <button type="button" onClick={startPlan} disabled={busy} className={btn.primary}>
            <PlayCircle size={13} /> Start cycle plan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {readOnly && (
            <div className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <Lock size={13} /> Session closed on {session?.closedAt} — read-only archive.
            </div>
          )}

          {/* Stage rail */}
          <ol className="flex flex-wrap gap-1">
            {EXAM_STAGE_ORDER.map((stage) => {
              const pct = stageCompletion(plan, stage);
              const active = stage === plan.stage;
              const past =
                EXAM_STAGE_ORDER.indexOf(stage) <
                EXAM_STAGE_ORDER.indexOf(plan.stage);
              return (
                <li
                  key={stage}
                  className={`px-2 py-1 rounded-md border text-[10px] font-bold ${
                    active
                      ? "bg-brand-700 text-white border-brand-700"
                      : past || pct === 100
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-white text-slate-500 border-slate-200"
                  }`}
                  title={`${EXAM_STAGE_LABELS[stage]} · ${pct}%`}
                >
                  {EXAM_STAGE_LABELS[stage]} · {pct}%
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black text-navy-900">
              Current stage: {EXAM_STAGE_LABELS[plan.stage]}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              {completion}% complete · {blockers.length} blocker(s)
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={advance}
                disabled={busy || readOnly || blockers.length > 0}
                className={btn.primary}
                title={blockers.length > 0 ? blockers.map((b) => b.title).join("; ") : "Advance to the next stage"}
              >
                <ArrowRight size={13} /> Advance stage
              </button>
              <button
                type="button"
                onClick={close}
                disabled={busy || readOnly}
                className={btn.danger}
              >
                <Lock size={13} /> Close session
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800 flex items-start gap-1.5">
              <ShieldAlert size={13} className="mt-0.5 shrink-0" /> {error}
            </div>
          )}

          {/* Current-stage checklist */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-[9px] uppercase tracking-wider text-slate-500 sticky top-0">
                <tr>
                  <th className="px-3 py-1.5">Task</th>
                  <th className="px-2 py-1.5">Owner</th>
                  <th className="px-2 py-1.5">Due</th>
                  <th className="px-2 py-1.5">State</th>
                  <th className="px-2 py-1.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {currentItems.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-semibold text-navy-900">
                      {item.title}
                      {item.required && <span className="text-rose-500"> *</span>}
                    </td>
                    <td className="px-2 py-1.5 text-slate-500">{item.owner}</td>
                    <td className="px-2 py-1.5 font-mono text-slate-500">
                      {item.dueDate ?? "—"}
                    </td>
                    <td className="px-2 py-1.5">
                      {item.done ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 size={12} /> Done
                        </span>
                      ) : item.waived ? (
                        <span className="text-amber-700 font-bold" title={item.note}>
                          Waived
                        </span>
                      ) : (
                        <span className="text-slate-500 flex items-center gap-1">
                          <Circle size={10} /> Open
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      {!readOnly && (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={busy || item.waived}
                            onClick={() => toggle(item.id, !item.done)}
                            className={btn.ghost}
                          >
                            {item.done ? "Reopen" : "Mark done"}
                          </button>
                          {!item.done && !item.waived && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setWaiveFor(waiveFor === item.id ? null : item.id)}
                              className={btn.accent}
                            >
                              Waive
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {waiveFor && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
              <span className="text-[11px] font-bold text-amber-900">Waiver reason (stored in the audit trail):</span>
              <input
                value={waiveReason}
                onChange={(e) => setWaiveReason(e.target.value)}
                className="flex-1 min-w-[220px] px-2 py-1 rounded-md border border-amber-300 bg-white text-[11px]"
                placeholder="e.g. SPPU circular 123/2026 exempts this step"
              />
              <button
                type="button"
                disabled={busy || !waiveReason.trim()}
                onClick={() => waive(waiveFor)}
                className={btn.accent}
              >
                Confirm waiver
              </button>
              <button type="button" onClick={() => setWaiveFor(null)} className={btn.ghost}>
                <XCircle size={12} /> Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
